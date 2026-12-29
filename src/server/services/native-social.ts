import {
  nativeSocialDraftSchema,
  officialSocial,
  type NativeChannel,
  type NativeSocialDraft,
} from "@/lib/native-social-contracts";
import { activity, credential } from "./growth-settings";
import {
  digestHex,
  fetchWithTimeout,
  readProviderJson,
  type CommerceEnv,
} from "../integrations/provider-runtime";

const GRAPH = "https://graph.facebook.com/v27.0/";
const THREADS = "https://graph.threads.net/v1.0/";
const providerKey = (channel: NativeChannel) =>
  channel === "threads" ? "threads_social" : "meta_social";
const scopes = {
  facebook: ["pages_manage_posts", "pages_read_engagement", "pages_show_list"],
  instagram: ["instagram_basic", "instagram_content_publish", "pages_read_engagement"],
  threads: ["threads_basic", "threads_content_publish"],
};
type GraphResult = {
  id?: string;
  post_id?: string;
  video_id?: string;
  upload_url?: string;
  status?: string;
  status_code?: string;
  name?: string;
  username?: string;
  instagram_business_account?: { id: string; username: string };
  data?: unknown;
  error?: { code?: number };
  success?: boolean;
};
class SocialProviderError extends Error {
  constructor(
    readonly code: string,
    readonly uncertain = false,
  ) {
    super(code);
  }
}
function id(value: unknown): string {
  if (typeof value !== "string" || !/^\d{1,32}(?:_\d{1,32})?$/.test(value))
    throw new SocialProviderError("invalid_provider_id");
  return value;
}
async function graph(
  channel: NativeChannel,
  token: string,
  path: string,
  params: Record<string, string> = {},
  method: "GET" | "POST" = "GET",
  base?: string,
): Promise<GraphResult> {
  const url = new URL(path, base ?? (channel === "threads" ? THREADS : GRAPH));
  if (method === "GET") url.search = new URLSearchParams(params).toString();
  let response: Response;
  try {
    response = await fetchWithTimeout(
      url,
      {
        method,
        redirect: "error",
        headers: { authorization: `Bearer ${token}` },
        ...(method === "POST" ? { body: new URLSearchParams(params) } : {}),
      },
      12_000,
    );
  } catch {
    throw new SocialProviderError("provider_connection_interrupted", method === "POST");
  }
  let result: GraphResult;
  try {
    result = (await readProviderJson(response)) as GraphResult;
  } catch {
    throw new SocialProviderError("provider_response_unreadable", method === "POST");
  }
  if (!response.ok || result.error)
    throw new SocialProviderError(
      `provider_${result.error?.code ?? response.status}`,
      method === "POST" && response.status >= 500,
    );
  return result;
}

type DebugToken = {
  is_valid?: boolean;
  scopes?: string[];
  expires_at?: number;
  data_access_expires_at?: number;
  app_id?: string;
  granular_scopes?: Array<{ scope: string; target_ids?: string[] }>;
};
async function verifyConnection(env: CommerceEnv, channel: NativeChannel) {
  const token = await credential(env, providerKey(channel));
  if (!token) throw new SocialProviderError("token_missing");
  let accountId: string;
  let debug: GraphResult;
  if (channel === "threads") {
    const profile = await graph(channel, token, "me", { fields: "id,username" });
    if (profile.username?.toLowerCase() !== officialSocial.threads.label)
      throw new SocialProviderError("wrong_account");
    accountId = id(profile.id);
    debug = await graph(
      channel,
      token,
      "debug_token",
      { input_token: token },
      "GET",
      "https://graph.threads.net/",
    );
  } else {
    const page = await graph(channel, token, "me", {
      fields:
        channel === "instagram" ? "id,name,instagram_business_account{id,username}" : "id,name",
    });
    if (page.id !== officialSocial.facebook.remoteId)
      throw new SocialProviderError("wrong_account");
    accountId = page.id;
    if (channel === "instagram") {
      const ig = page.instagram_business_account;
      if (
        !ig ||
        ig.id !== officialSocial.instagram.remoteId ||
        ig.username.toLowerCase() !== officialSocial.instagram.label
      )
        throw new SocialProviderError("wrong_account");
      accountId = ig.id;
    }
    const appToken = await credential(env, "meta_social_app");
    if (!appToken) throw new SocialProviderError("app_token_missing");
    debug = await graph(channel, appToken, "debug_token", { input_token: token });
  }
  const data = debug.data as DebugToken | undefined;
  if (!data?.is_valid || !scopes[channel].every((scope) => data.scopes?.includes(scope)))
    throw new SocialProviderError("publishing_permissions_missing");
  const expiry = [data.expires_at, data.data_access_expires_at].filter(
    (v): v is number => typeof v === "number" && v > 0,
  );
  if (expiry.some((v) => v * 1000 <= Date.now())) throw new SocialProviderError("token_expired");
  for (const scope of data.granular_scopes ?? []) {
    if (
      scopes[channel].includes(scope.scope) &&
      scope.target_ids?.length &&
      !scope.target_ids.includes(accountId) &&
      !scope.target_ids.includes(officialSocial.facebook.remoteId)
    )
      throw new SocialProviderError("account_scope_mismatch");
  }
  return {
    token,
    accountId,
    expiresAt: expiry.length ? Math.min(...expiry) * 1000 : null,
    scopes: data.scopes ?? [],
    appId: data.app_id ?? null,
  };
}

export async function inspectNativeConnection(
  env: CommerceEnv,
  channel: NativeChannel,
  actor: string,
) {
  const now = new Date().toISOString();
  try {
    const account = await verifyConnection(env, channel);
    const existing = await env.DB.prepare(
      "SELECT external_account_id FROM social_accounts WHERE id=?",
    )
      .bind(officialSocial[channel].accountId)
      .first<{ external_account_id: string | null }>();
    // Never silently switch a verified Threads destination to a different profile ID.
    if (existing?.external_account_id && existing.external_account_id !== account.accountId)
      throw new SocialProviderError("wrong_account");
    const formats =
      channel === "threads"
        ? ["post", "video", "carousel"]
        : ["post", "story", "reel", "video", "carousel"];
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE social_accounts SET external_account_id=?,capabilities_json=?,status='active',updated_at=? WHERE id=?",
      ).bind(account.accountId, JSON.stringify(formats), now, officialSocial[channel].accountId),
      env.DB.prepare(
        "UPDATE social_api_connections SET status='active',verified_at=?,expires_at=?,error_code=NULL,scopes_json=?,app_id=? WHERE account_id=?",
      ).bind(
        now,
        account.expiresAt ? new Date(account.expiresAt).toISOString() : null,
        JSON.stringify(account.scopes),
        account.appId,
        officialSocial[channel].accountId,
      ),
      activity(env.DB, actor, "social.native_verified", channel, now),
    ]);
    return {
      connected: true,
      accountId: account.accountId,
      expiresAt: account.expiresAt,
      scopes: account.scopes,
    };
  } catch (error) {
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE social_api_connections SET status='degraded',error_code=? WHERE account_id=?",
      ).bind(
        error instanceof SocialProviderError ? error.code : "connection_check_failed",
        officialSocial[channel].accountId,
      ),
      activity(env.DB, actor, "social.native_verification_failed", channel, now),
    ]);
    return {
      connected: false,
      error: error instanceof SocialProviderError ? error.code : "connection_check_failed",
    };
  }
}

export async function createNativeSocialDraft(
  env: CommerceEnv,
  input: NativeSocialDraft,
  actor: string,
) {
  const draft = nativeSocialDraftSchema.parse(input);
  const when = Date.parse(draft.scheduledAt);
  const now = new Date().toISOString();
  if (when < Date.now() - 60_000 || when > Date.now() + 30 * 86_400_000)
    throw new Error("Alege o dată de publicare în următoarele 30 de zile.");
  const account = await env.DB.prepare(
    "SELECT a.external_account_id AS remoteId FROM social_accounts a JOIN social_api_connections c ON c.account_id=a.id WHERE a.id=? AND c.status='active' AND (c.expires_at IS NULL OR c.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now'))",
  )
    .bind(officialSocial[draft.channel].accountId)
    .first<{ remoteId: string }>();
  if (!account?.remoteId) throw new Error("Verifică întâi contul API oficial.");
  const spec = {
    ...draft,
    scheduledAt: new Date(when).toISOString(),
    accountId: officialSocial[draft.channel].accountId,
    externalAccountId: account.remoteId,
  };
  const revision = await digestHex("SHA-256", JSON.stringify(spec));
  const postId = `${revision.slice(0, 8)}-${revision.slice(8, 12)}-5${revision.slice(13, 16)}-8${revision.slice(17, 20)}-${revision.slice(20, 32)}`;
  const approvalId = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR IGNORE INTO social_posts(id,account_id,post_type,status,caption,media_json,campaign_json,scheduled_at,created_by,created_at,updated_at,content_sha256) VALUES(?,?,?,'review',?,?,?,?,?,?,?,?)`,
    ).bind(
      postId,
      spec.accountId,
      spec.format,
      spec.caption,
      JSON.stringify(spec.media),
      JSON.stringify({ platform: spec.channel, delivery: "native_api", revision }),
      spec.scheduledAt,
      actor,
      now,
      now,
      revision,
    ),
    env.DB.prepare(
      `INSERT INTO approval_requests(id,request_type,entity_type,entity_id,risk_level,summary,proposed_action_json,status,requested_by_admin_id,created_at,expires_at) SELECT ?,'social_publish','social_post',?,'critical',?,?,'pending',?,?,? WHERE NOT EXISTS(SELECT 1 FROM approval_requests WHERE entity_type='social_post' AND entity_id=?)`,
    ).bind(
      approvalId,
      postId,
      `Publicare API ${spec.channel} · ${spec.format}`,
      JSON.stringify({
        operation: "publish",
        socialPostId: postId,
        revisionHash: revision,
        nativeSpec: spec,
      }),
      actor,
      now,
      new Date(when + 24 * 3600_000).toISOString(),
      postId,
    ),
    activity(env.DB, actor, "social.native_draft_created", postId, now),
  ]);
  const request = await env.DB.prepare(
    "SELECT id FROM approval_requests WHERE entity_type='social_post' AND entity_id=?",
  )
    .bind(postId)
    .first<{ id: string }>();
  return { postId, approvalId: request?.id ?? approvalId, revision };
}

type ApprovedRow = {
  id: string;
  account_id: string;
  caption: string;
  post_type: string;
  media_json: string;
  scheduled_at: string;
  content_sha256: string;
  action_snapshot_json: string;
  approval_id: string;
  external_id: string | null;
};
const eligibility = `p.external_post_id IS NULL AND p.status IN ('review','approved','scheduled','publishing') AND json_extract(p.campaign_json,'$.delivery')='native_api' AND json_extract(p.campaign_json,'$.workspaceArchive.at') IS NULL AND p.scheduled_at<=? AND a.status='approved' AND a.request_type='social_publish' AND (a.expires_at IS NULL OR a.expires_at>?) AND json_extract(r.action_snapshot_json,'$.revisionHash')=p.content_sha256`;
async function readApproved(db: D1Database, postId: string) {
  const now = new Date().toISOString();
  return db
    .prepare(
      `SELECT p.id,p.account_id,p.caption,p.post_type,p.media_json,p.scheduled_at,p.content_sha256,r.action_snapshot_json,a.id AS approval_id,p.external_post_id AS external_id FROM social_posts p JOIN approval_requests a ON a.entity_type='social_post' AND a.entity_id=p.id JOIN approval_requirements r ON r.approval_request_id=a.id WHERE p.id=? AND ${eligibility} ORDER BY a.created_at DESC LIMIT 1`,
    )
    .bind(postId, now, now)
    .first<ApprovedRow>();
}
function sameSpec(
  row: ApprovedRow,
  spec: NativeSocialDraft & { accountId: string; externalAccountId: string },
) {
  return (
    row.account_id === spec.accountId &&
    row.caption === spec.caption &&
    row.post_type === spec.format &&
    row.scheduled_at === spec.scheduledAt &&
    row.media_json === JSON.stringify(spec.media)
  );
}

export async function enqueueNativeSocial(env: CommerceEnv) {
  const now = new Date().toISOString();
  const rows = await env.DB.prepare(
    `SELECT DISTINCT p.id FROM social_posts p JOIN approval_requests a ON a.entity_type='social_post' AND a.entity_id=p.id JOIN approval_requirements r ON r.approval_request_id=a.id WHERE ${eligibility} AND NOT EXISTS(SELECT 1 FROM provider_operations o WHERE o.provider='native_social' AND o.idempotency_key=p.id AND (o.status!='pending' OR o.next_retry_at>?)) ORDER BY p.scheduled_at LIMIT 4`,
  )
    .bind(now, now, now)
    .all<{ id: string }>();
  if (rows.results.length)
    await env.COMMERCE_EVENTS.sendBatch(
      rows.results.map((row) => ({
        body: { version: 8, type: "social.native", postId: row.id },
        contentType: "json",
      })),
    );
}

// A durable receipt gates final publication. A timeout after submission is never retried automatically.
export async function processNativeSocial(env: CommerceEnv, postId: string) {
  if (env.APP_ENV !== "production") return;
  const db = env.DB;
  const row = await readApproved(db, postId);
  if (!row) return;
  const snapshot = JSON.parse(row.action_snapshot_json) as {
    nativeSpec: NativeSocialDraft & { accountId: string; externalAccountId: string };
  };
  const spec = snapshot.nativeSpec;
  const { accountId, externalAccountId, ...draft } = spec;
  if (
    !nativeSocialDraftSchema.safeParse(draft).success ||
    !sameSpec(row, spec) ||
    (await digestHex("SHA-256", JSON.stringify(spec))) !== row.content_sha256
  )
    return;
  const account = await db
    .prepare(
      "SELECT a.external_account_id AS id,c.status FROM social_accounts a JOIN social_api_connections c ON c.account_id=a.id WHERE a.id=?",
    )
    .bind(accountId)
    .first<{ id: string; status: string }>();
  if (
    account?.status !== "active" ||
    account.id !== externalAccountId ||
    accountId !== officialSocial[spec.channel].accountId
  )
    return;
  // The approval authorizes exactly this schedule. Old and externally scheduled rows are excluded.
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT OR IGNORE INTO provider_operations(id,provider,operation_type,entity_type,entity_id,idempotency_key,environment,status,request_hash,created_at,updated_at) VALUES(?,'native_social','social.publish','social_post',?,?,'production','pending',?,?,?)`,
    )
    .bind(crypto.randomUUID(), postId, postId, row.content_sha256, now, now)
    .run();
  const claim = await db
    .prepare(
      `UPDATE provider_operations SET status='processing',attempt_count=attempt_count+1,updated_at=? WHERE provider='native_social' AND idempotency_key=? AND status='pending' AND request_hash=? AND attempt_count<6 AND (next_retry_at IS NULL OR next_retry_at<=?)`,
    )
    .bind(now, postId, row.content_sha256, now)
    .run();
  if (!claim.meta.changes) return;
  let checkpoint: { container?: string; children?: string[]; video?: string } = {};
  try {
    const operation = await db
      .prepare(
        "SELECT response_summary_json FROM provider_operations WHERE provider='native_social' AND idempotency_key=?",
      )
      .bind(postId)
      .first<{ response_summary_json: string }>();
    checkpoint = JSON.parse(operation?.response_summary_json ?? "{}");
    const current = await readApproved(db, postId);
    if (!current || !sameSpec(current, spec)) throw new SocialProviderError("approval_changed");
    const verified = await verifyConnection(env, spec.channel);
    if (verified.accountId !== externalAccountId) throw new SocialProviderError("wrong_account");
    const token = verified.token;
    for (const media of spec.media) {
      const url = new URL(media.url);
      if (url.pathname.startsWith("/media/")) {
        const record = await db
          .prepare(
            "SELECT 1 AS allowed FROM product_media WHERE id=? AND status='active' AND public_access=1 AND rights_status='cleared' AND marketing_approved=1 AND media_type=?",
          )
          .bind(url.pathname.slice(7), media.kind)
          .first();
        if (!record) throw new SocialProviderError("media_rights_or_access_unverified");
      } else if (url.pathname.startsWith("/jurnal/media/")) {
        const imageId = url.pathname
          .split("/")
          .at(-1)
          ?.replace(/\.jpg$/, "");
        const published = await db
          .prepare("SELECT 1 FROM journal_editorial_media WHERE id=? AND published_at IS NOT NULL")
          .bind(imageId ?? "")
          .first();
        if (!published || media.kind !== "image")
          throw new SocialProviderError("media_unavailable");
      } else {
        const response = await env.ASSETS.fetch(new Request(url, { method: "HEAD" }));
        const mime = response.headers.get("content-type") ?? "";
        if (
          !response.ok ||
          !(media.kind === "video"
            ? mime.startsWith("video/mp4")
            : mime.startsWith("image/jpeg") || mime.startsWith("image/png"))
        )
          throw new SocialProviderError("media_unavailable");
      }
    }

    const call = (path: string, params: Record<string, string>) =>
      graph(spec.channel, token, path, params, "POST");
    const save = async () => {
      await db
        .prepare(
          "UPDATE provider_operations SET response_summary_json=?,updated_at=? WHERE provider='native_social' AND idempotency_key=? AND status='processing'",
        )
        .bind(JSON.stringify(checkpoint), new Date().toISOString(), postId)
        .run();
    };
    const check = async (container: string) => {
      const result = await graph(spec.channel, token, id(container), {
        fields: spec.channel === "threads" ? "status" : "status_code",
      });
      return result.status_code ?? result.status;
    };
    const pause = async () => {
      await db
        .prepare(
          `UPDATE provider_operations SET status=CASE WHEN attempt_count>=6 THEN 'failed' ELSE 'pending' END,error_code=CASE WHEN attempt_count>=6 THEN 'processing_timeout' ELSE NULL END,next_retry_at=?,updated_at=? WHERE provider='native_social' AND idempotency_key=? AND status='processing'`,
        )
        .bind(new Date(Date.now() + 60_000).toISOString(), new Date().toISOString(), postId)
        .run();
      await db
        .prepare(
          "UPDATE social_posts SET status='failed',last_error_message='Procesarea materialului a depășit limita.',updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM provider_operations WHERE provider='native_social' AND idempotency_key=? AND status='failed')",
        )
        .bind(new Date().toISOString(), postId, postId)
        .run();
    };
    await db
      .prepare(
        "UPDATE social_posts SET status='publishing',updated_at=? WHERE id=? AND external_post_id IS NULL",
      )
      .bind(now, postId)
      .run();
    let path: string;
    let params: Record<string, string>;
    if (spec.channel === "facebook") {
      if (
        spec.format === "carousel" ||
        (spec.format === "story" && spec.media[0]?.kind === "image")
      ) {
        checkpoint.children ??= [];
        for (const media of spec.media.slice(checkpoint.children.length)) {
          const photo = await call(`${externalAccountId}/photos`, {
            url: media.url,
            published: "false",
          });
          checkpoint.children.push(id(photo.id));
          await save();
        }
        path = `${externalAccountId}/${spec.format === "story" ? "photo_stories" : "feed"}`;
        params =
          spec.format === "story"
            ? { photo_id: checkpoint.children[0] }
            : {
                message: spec.caption,
                attached_media: JSON.stringify(
                  checkpoint.children.map((media_fbid) => ({ media_fbid })),
                ),
              };
      } else if (spec.format === "reel" || spec.format === "story") {
        const edge = spec.format === "reel" ? "video_reels" : "video_stories";
        if (!checkpoint.video) {
          const start = await call(`${externalAccountId}/${edge}`, { upload_phase: "start" });
          const upload = new URL(start.upload_url ?? "");
          if (
            upload.protocol !== "https:" ||
            upload.hostname !== "rupload.facebook.com" ||
            upload.username ||
            upload.password
          )
            throw new SocialProviderError("invalid_upload_destination");
          const result = await fetchWithTimeout(
            upload,
            {
              method: "POST",
              redirect: "error",
              headers: { authorization: `OAuth ${token}`, file_url: spec.media[0].url },
            },
            20_000,
          );
          const body = (await readProviderJson(result)) as GraphResult;
          if (!result.ok || !body.success) throw new SocialProviderError("video_upload_failed");
          checkpoint.video = id(start.video_id);
          await save();
        }
        path = `${externalAccountId}/${edge}`;
        params = {
          upload_phase: "finish",
          video_id: checkpoint.video,
          ...(spec.format === "reel"
            ? { video_state: "PUBLISHED", description: spec.caption }
            : {}),
        };
      } else if (spec.media[0]?.kind === "video") {
        path = `${externalAccountId}/videos`;
        params = { file_url: spec.media[0].url, description: spec.caption, published: "true" };
      } else if (spec.media[0]) {
        path = `${externalAccountId}/photos`;
        params = { url: spec.media[0].url, caption: spec.caption, published: "true" };
      } else {
        path = `${externalAccountId}/feed`;
        params = { message: spec.caption };
      }
    } else {
      const threads = spec.channel === "threads";
      const edge = threads ? "threads" : "media";
      const mediaParams = (media: NativeSocialDraft["media"][number]) => ({
        [media.kind === "image" ? "image_url" : "video_url"]: media.url,
        ...(threads
          ? { media_type: media.kind.toUpperCase() }
          : { ...(media.kind === "video" ? { media_type: "VIDEO" } : {}) }),
        ...(media.kind === "image" && media.alt ? { alt_text: media.alt } : {}),
      });
      if (!checkpoint.container) {
        let create: Record<string, string>;
        if (spec.format === "carousel") {
          checkpoint.children ??= [];
          for (const media of spec.media.slice(checkpoint.children.length)) {
            const child = await call(`${externalAccountId}/${edge}`, {
              ...mediaParams(media),
              is_carousel_item: "true",
            });
            checkpoint.children.push(id(child.id));
            await save();
          }
          for (const child of checkpoint.children) {
            const state = await check(child);
            if (state === "IN_PROGRESS") {
              await pause();
              return;
            }
            if (state !== "FINISHED") throw new SocialProviderError("child_container_failed");
          }
          create = {
            media_type: "CAROUSEL",
            children: checkpoint.children.join(","),
            [threads ? "text" : "caption"]: spec.caption,
          };
        } else {
          create = spec.media[0] ? mediaParams(spec.media[0]) : { media_type: "TEXT" };
          if (spec.format === "reel" || (!threads && spec.format === "video"))
            create.media_type = "REELS";
          if (spec.format === "story") create.media_type = "STORIES";
          else create[threads ? "text" : "caption"] = spec.caption;
        }
        checkpoint.container = id((await call(`${externalAccountId}/${edge}`, create)).id);
        await save();
      }
      const state = await check(checkpoint.container);
      if (state === "IN_PROGRESS") {
        await pause();
        return;
      }
      if (state !== "FINISHED") throw new SocialProviderError("container_not_ready");
      path = `${externalAccountId}/${threads ? "threads_publish" : "media_publish"}`;
      params = { creation_id: checkpoint.container };
    }
    // Revalidate immediately before the sole public action, including the immutable approval.
    const final = await readApproved(db, postId);
    if (!final || !sameSpec(final, spec)) throw new SocialProviderError("approval_changed");
    const result = await graph(
      spec.channel,
      token,
      path,
      params,
      "POST",
      spec.channel === "facebook" && path.endsWith("/videos")
        ? "https://graph-video.facebook.com/v27.0/"
        : undefined,
    );
    const remoteId = id(
      result.post_id ??
        result.id ??
        result.video_id ??
        (result.success === true ? checkpoint.video : undefined),
    );
    const finished = new Date().toISOString();
    await db.batch([
      db
        .prepare(
          "UPDATE provider_operations SET status='succeeded',external_id=?,completed_at=?,updated_at=?,response_summary_json=? WHERE provider='native_social' AND idempotency_key=? AND status='processing'",
        )
        .bind(remoteId, finished, finished, JSON.stringify(checkpoint), postId),
      db
        .prepare(
          "UPDATE social_posts SET status='published',external_post_id=?,published_at=?,updated_at=? WHERE id=? AND external_post_id IS NULL",
        )
        .bind(remoteId, finished, finished, postId),
      activity(db, null, "social.native_published", postId, finished),
    ]);
  } catch (error) {
    const code = error instanceof SocialProviderError ? error.code : "requires_reconciliation";
    const uncertain = !(error instanceof SocialProviderError) || error.uncertain;
    await db.batch([
      db
        .prepare(
          "UPDATE provider_operations SET status='failed',error_code=?,updated_at=? WHERE provider='native_social' AND idempotency_key=? AND status='processing'",
        )
        .bind(uncertain ? "publication_uncertain" : code, new Date().toISOString(), postId),
      db
        .prepare(
          "UPDATE social_posts SET status='failed',last_error_message=?,updated_at=? WHERE id=? AND external_post_id IS NULL",
        )
        .bind(
          uncertain
            ? "Rezultat incert. Verifică postarea în platformă înaintea oricărei retrimiteri."
            : code,
          new Date().toISOString(),
          postId,
        ),
    ]);
  }
}

/** Read only provider-owned posts, imported by account + provider ID. Never republish imported rows. */
export async function syncNativeCalendar(
  env: CommerceEnv,
  channel: NativeChannel,
  actor: string | null,
) {
  try {
    return await importCalendarEntries(env, channel, actor);
  } catch (error) {
    const code = error instanceof SocialProviderError ? error.code : "calendar_sync_failed";
    await env.DB.prepare(
      "UPDATE social_api_connections SET error_code=? WHERE account_id=? AND status='active'",
    )
      .bind(code, officialSocial[channel].accountId)
      .run();
    throw error;
  }
}
async function importCalendarEntries(
  env: CommerceEnv,
  channel: NativeChannel,
  actor: string | null,
) {
  const connection = await verifyConnection(env, channel);
  const account = await env.DB.prepare(
    "SELECT c.status,a.external_account_id AS id FROM social_accounts a JOIN social_api_connections c ON c.account_id=a.id WHERE a.id=?",
  )
    .bind(officialSocial[channel].accountId)
    .first<{ status: string; id: string }>();
  if (account?.status !== "active" || account.id !== connection.accountId)
    throw new Error("Verifică întâi contul oficial.");
  const external = connection.accountId;
  const edge = { facebook: "published_posts", instagram: "media", threads: "threads" }[channel];
  const fields = {
    facebook: "id,message,created_time,permalink_url",
    instagram: "id,caption,media_type,timestamp,permalink",
    threads: "id,text,media_type,timestamp,permalink",
  }[channel];
  const data = await graph(channel, connection.token, `${external}/${edge}`, {
    fields,
    limit: "25",
  });
  if (!Array.isArray(data.data)) throw new SocialProviderError("provider_response_unreadable");
  const entries = data.data;
  const schedules =
    channel === "facebook"
      ? await graph(channel, connection.token, `${external}/scheduled_posts`, {
          fields: "id,message,scheduled_publish_time",
          limit: "25",
        })
      : null;
  if (schedules && !Array.isArray(schedules.data))
    throw new SocialProviderError("provider_response_unreadable");
  const scheduled = Array.isArray(schedules?.data) ? schedules.data : [];
  const now = new Date().toISOString();
  const counts = { published: 0, scheduled: 0 };
  const statements: D1PreparedStatement[] = [];
  for (const [items, state] of [
    [entries, "published"],
    [scheduled, "scheduled"],
  ] as const) {
    for (const entry of items) {
      if (!entry || typeof entry !== "object") continue;
      let remote: string;
      try {
        remote = id(entry.id);
      } catch {
        continue;
      }
      const timestamp =
        state === "scheduled"
          ? Number(entry.scheduled_publish_time) * 1000
          : Date.parse(entry.timestamp ?? entry.created_time ?? "");
      if (!Number.isFinite(timestamp) || timestamp <= 0) continue;
      const date = new Date(timestamp).toISOString();
      const caption = String(entry.caption ?? entry.message ?? entry.text ?? "").slice(0, 8000);
      if (state === "published" && timestamp < Date.now() - 30 * 86_400_000) continue;
      counts[state]++;
      const local = `social_remote_${channel}_${remote}`;
      const permalink = String(entry.permalink ?? entry.permalink_url ?? "");
      const mediaType = String(entry.media_type ?? "");
      const format =
        mediaType === "VIDEO"
          ? "video"
          : mediaType === "CAROUSEL_ALBUM" || mediaType === "CAROUSEL"
            ? "carousel"
            : "post";
      statements.push(
        env.DB.prepare(
          `INSERT OR IGNORE INTO social_posts(id,account_id,post_type,status,caption,campaign_json,scheduled_at,published_at,external_post_id,created_by,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM social_posts WHERE account_id=? AND external_post_id=?)`,
        ).bind(
          local,
          officialSocial[channel].accountId,
          format,
          state,
          caption,
          JSON.stringify({ platform: channel, delivery: "external_import", permalink }),
          state === "scheduled" ? date : null,
          state === "published" ? date : null,
          remote,
          actor,
          now,
          now,
          officialSocial[channel].accountId,
          remote,
        ),
      );
      if (state === "published")
        statements.push(
          env.DB.prepare(
            "UPDATE social_posts SET status='published',published_at=?,updated_at=? WHERE account_id=? AND external_post_id=? AND status='scheduled'",
          ).bind(date, now, officialSocial[channel].accountId, remote),
        );
      if (state === "scheduled")
        statements.push(
          env.DB.prepare(
            `INSERT OR IGNORE INTO provider_operations(id,provider,operation_type,entity_type,entity_id,idempotency_key,environment,status,external_id,created_at,updated_at) SELECT ?,'meta','social.schedule','social_post',id,?,'production','succeeded',?,?,? FROM social_posts WHERE account_id=? AND external_post_id=? LIMIT 1`,
          ).bind(
            crypto.randomUUID(),
            `remote:${channel}:${remote}`,
            remote,
            now,
            now,
            officialSocial[channel].accountId,
            remote,
          ),
        );
    }
  }
  for (let i = 0; i < statements.length; i += 40) await env.DB.batch(statements.slice(i, i + 40));
  await env.DB.batch([
    env.DB.prepare("UPDATE social_accounts SET last_synced_at=?,updated_at=? WHERE id=?").bind(
      now,
      now,
      officialSocial[channel].accountId,
    ),
    env.DB.prepare(
      "UPDATE social_api_connections SET last_synced_at=?,error_code=NULL WHERE account_id=?",
    ).bind(now, officialSocial[channel].accountId),
    activity(env.DB, actor, "social.native_calendar_import", channel, now),
  ]);
  return counts;
}

export async function readNativeCalendar(db: D1Database) {
  const [accounts, posts] = await Promise.all([
    db
      .prepare(
        "SELECT a.id,a.provider,a.label,c.status,a.external_account_id AS externalId,c.last_synced_at AS lastSyncedAt,c.verified_at AS verifiedAt,c.expires_at AS expiresAt,c.error_code AS errorCode FROM social_accounts a JOIN social_api_connections c ON c.account_id=a.id",
      )
      .all<{
        id: string;
        provider: string;
        label: string;
        status: string;
        externalId: string | null;
        lastSyncedAt: string | null;
        verifiedAt: string | null;
        expiresAt: string | null;
        errorCode: string | null;
      }>(),
    db
      .prepare(
        `SELECT p.id,p.caption,p.post_type AS format,p.status,p.scheduled_at AS scheduledAt,p.published_at AS publishedAt,p.external_post_id AS externalId,sa.provider,json_extract(p.campaign_json,'$.delivery') AS delivery,o.status AS deliveryStatus,o.error_code AS errorCode,p.last_error_message AS errorMessage FROM social_posts p LEFT JOIN social_accounts sa ON sa.id=p.account_id LEFT JOIN provider_operations o ON o.provider='native_social' AND o.idempotency_key=p.id WHERE json_extract(p.campaign_json,'$.workspaceArchive.at') IS NULL ORDER BY COALESCE(p.scheduled_at,p.published_at,p.created_at) DESC LIMIT 100`,
      )
      .all<{
        id: string;
        caption: string;
        format: string;
        status: string;
        scheduledAt: string | null;
        publishedAt: string | null;
        externalId: string | null;
        provider: string | null;
        delivery: string | null;
        deliveryStatus: string | null;
        errorCode: string | null;
        errorMessage: string | null;
      }>(),
  ]);
  return { accounts: accounts.results, posts: posts.results };
}

/** Each verified channel is refreshed once per day; no requests when no API connection is active. */
export async function enqueueNativeCalendarSync(env: CommerceEnv) {
  const threshold = new Date(Date.now() - 24 * 3600_000).toISOString();
  const rows = await env.DB.prepare(
    `SELECT a.provider AS channel FROM social_api_connections c JOIN social_accounts a ON a.id=c.account_id WHERE c.status='active' AND (c.expires_at IS NULL OR c.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')) AND (c.sync_attempt_at IS NULL OR c.sync_attempt_at<?) AND (c.last_synced_at IS NULL OR c.last_synced_at<?) LIMIT 3`,
  )
    .bind(threshold, threshold)
    .all<{ channel: NativeChannel }>();
  if (rows.results.length)
    await env.COMMERCE_EVENTS.sendBatch(
      rows.results.map((row) => ({
        body: { version: 8, type: "social.calendar_sync", channel: row.channel },
        contentType: "json",
      })),
    );
}
export async function processNativeCalendarSync(env: CommerceEnv, channel: NativeChannel) {
  if (env.APP_ENV !== "production") return;
  const now = new Date().toISOString(),
    threshold = new Date(Date.now() - 24 * 3600_000).toISOString();
  const account = officialSocial[channel].accountId;
  const claim = await env.DB.prepare(
    "UPDATE social_api_connections SET sync_attempt_at=? WHERE account_id=? AND status='active' AND (expires_at IS NULL OR expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')) AND (sync_attempt_at IS NULL OR sync_attempt_at<?) AND (last_synced_at IS NULL OR last_synced_at<?)",
  )
    .bind(now, account, threshold, threshold)
    .run();
  if (!claim.meta.changes) return;
  try {
    await syncNativeCalendar(env, channel, null);
  } catch {
    // The failed attempt is recorded by syncNativeCalendar. Keep the existing daily retry window.
  }
}

/** Read comments/replies for one identified owned publication, with no background collection of user data. */
export async function readNativePostActivity(env: CommerceEnv, postId: string) {
  const row = await env.DB.prepare(
    "SELECT p.external_post_id AS externalId,a.provider AS channel FROM social_posts p JOIN social_accounts a ON a.id=p.account_id JOIN social_api_connections c ON c.account_id=a.id WHERE p.id=? AND p.status='published' AND c.status='active'",
  )
    .bind(postId)
    .first<{ externalId: string; channel: NativeChannel }>();
  if (!row?.externalId) throw new Error("Publicarea nu are un ID oficial verificat.");
  const verified = await verifyConnection(env, row.channel);
  const edge = row.channel === "threads" ? "replies" : "comments";
  const fields =
    row.channel === "facebook" ? "id,message,created_time,like_count" : "id,text,timestamp";
  const result = await graph(row.channel, verified.token, `${id(row.externalId)}/${edge}`, {
    fields,
    limit: "20",
  });
  return (Array.isArray(result.data) ? result.data : []).flatMap((entry) => {
    try {
      return [
        {
          id: id(entry.id),
          text: String(entry.text ?? entry.message ?? "").slice(0, 2000),
          time: String(entry.timestamp ?? entry.created_time ?? ""),
        },
      ];
    } catch {
      return [];
    }
  });
}

/** A cancellation is allowed before a public submission is claimed; an uncertain result stays locked. */
export async function cancelNativeSocialDraft(env: CommerceEnv, postId: string, actor: string) {
  const now = new Date().toISOString();
  const results = await env.DB.batch([
    env.DB.prepare(
      `UPDATE social_posts SET status='cancelled',updated_at=? WHERE id=? AND external_post_id IS NULL AND status IN ('review','approved','scheduled','publishing') AND json_extract(campaign_json,'$.delivery')='native_api' AND NOT EXISTS(SELECT 1 FROM provider_operations WHERE provider='native_social' AND idempotency_key=? AND status IN ('processing','succeeded','failed'))`,
    ).bind(now, postId, postId),
    env.DB.prepare(
      `UPDATE provider_operations SET status='cancelled',updated_at=? WHERE provider='native_social' AND idempotency_key=? AND status='pending' AND EXISTS(SELECT 1 FROM social_posts WHERE id=? AND status='cancelled')`,
    ).bind(now, postId, postId),
    env.DB.prepare(
      `UPDATE approval_requests SET status='rejected',reviewed_at=?,reviewed_by=? WHERE entity_type='social_post' AND entity_id=? AND status='pending' AND EXISTS(SELECT 1 FROM social_posts WHERE id=? AND status='cancelled')`,
    ).bind(now, actor, postId, postId),
  ]);
  if (!results[0].meta.changes)
    throw new Error("Postarea a fost preluată pentru publicare sau necesită reconciliere.");
  await activity(env.DB, actor, "social.native_cancelled", postId, now).run();
  return { ok: true };
}
