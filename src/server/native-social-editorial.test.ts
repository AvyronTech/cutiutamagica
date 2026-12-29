import { afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { nativeSocialDraftSchema } from "@/lib/native-social-contracts";
import {
  createNativeSocialDraft,
  processNativeSocial,
  enqueueNativeCalendarSync,
  processNativeCalendarSync,
  inspectNativeConnection,
  readNativeCalendar,
  syncNativeCalendar,
} from "./services/native-social";
import { recordApprovalDecision } from "./services/approval-orchestrator";
import { publishedJournal, saveJournalArticle } from "./services/journal-editorial";
import { journalCtaHref, journalCtaProblem } from "@/features/journal/cta";
import { listPublicCatalog } from "./db/catalog.repository";
import type { JournalDraft } from "@/features/journal/editorial-contracts";
import { renderSitemap, renderGuideSitemap } from "@/lib/seo-sitemap";
import { renderLlmsTxt } from "@/lib/seo-llms";
import { handleNativeSocialWebhook } from "./api/native-social-webhook";
import { hmacHex, type CommerceEnv } from "./integrations/provider-runtime";
const dbs: DatabaseSync[] = [];
function database() {
  const sql = new DatabaseSync(":memory:");
  dbs.push(sql);
  for (const name of readdirSync(resolve("cloudflare/d1/migrations")).sort())
    sql.exec(readFileSync(resolve("cloudflare/d1/migrations", name), "utf8"));
  const prepare = (query: string) => {
    let args: (string | number | null)[] = [];
    const stmt = {
      bind(...values: (string | number | null)[]) {
        args = values;
        return stmt;
      },
      async first<T>() {
        return (sql.prepare(query).get(...args) as T | undefined) ?? null;
      },
      async all<T>() {
        return { results: sql.prepare(query).all(...args) as T[], success: true };
      },
      async run() {
        return {
          success: true,
          meta: { changes: Number(sql.prepare(query).run(...args).changes) },
        };
      },
    };
    return stmt;
  };
  const db = {
    prepare,
    async batch(statements: ReturnType<typeof prepare>[]) {
      sql.exec("BEGIN");
      try {
        const results = [];
        for (const stmt of statements) results.push(await stmt.run());
        sql.exec("COMMIT");
        return results;
      } catch (e) {
        sql.exec("ROLLBACK");
        throw e;
      }
    },
  } as unknown as D1Database;
  sql.exec(
    "UPDATE social_accounts SET status='active',external_account_id='1154774271054604' WHERE id='social_facebook_page'",
  );
  sql.exec(
    "UPDATE social_api_connections SET status='active' WHERE account_id='social_facebook_page'",
  );
  const actor = String(sql.prepare("SELECT id FROM admin_users LIMIT 1").get()?.id ?? "");
  if (!actor) throw new Error("Missing test admin");
  return { sql, db, actor };
}
afterEach(() => {
  while (dbs.length) dbs.pop()?.close();
  vi.unstubAllGlobals();
});
const draft = () =>
  nativeSocialDraftSchema.parse({
    channel: "facebook",
    format: "post",
    caption: "O melodie din atelier.",
    media: [],
    scheduledAt: new Date(Date.now() - 1000).toISOString(),
    confirmedMediaRights: true,
  });
function fakeEnv(db: D1Database): CommerceEnv {
  return {
    DB: db,
    APP_ENV: "production",
    META_SOCIAL_PAGE_TOKEN: "page-token-test",
    META_SOCIAL_APP_TOKEN: "app-token-test",
  } as unknown as CommerceEnv;
}
async function approve(
  db: D1Database,
  sql: DatabaseSync,
  approvalId: string,
  actor: string,
  source: "admin_dashboard" | "codex_conversation",
) {
  const row = sql
    .prepare(
      "SELECT approval_code,revision_ref FROM approval_requirements WHERE approval_request_id=?",
    )
    .get(approvalId)!;
  return recordApprovalDecision(db, {
    approvalId,
    source,
    decision: "approved",
    approvalCode: String(row.approval_code),
    revisionRef: String(row.revision_ref),
    evidenceReference: "test-exact-approval",
    idempotencyKey: `${approvalId}:${source}`,
    actorAdminUserId: actor,
    actorLabel: "Test admin",
  });
}
describe("Native social editorial", { timeout: 30_000 }, () => {
  it("does not schedule expired connections or attempt a delayed import", async () => {
    const { db, sql } = database();
    const sendBatch = vi.fn();
    const env = { ...fakeEnv(db), COMMERCE_EVENTS: { sendBatch } } as unknown as CommerceEnv;
    sql.exec(
      "UPDATE social_api_connections SET expires_at='2001-01-01T00:00:00.000Z' WHERE account_id='social_facebook_page'",
    );
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    await enqueueNativeCalendarSync(env);
    await processNativeCalendarSync(env, "facebook");
    expect(sendBatch).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    sql.exec(
      "UPDATE social_api_connections SET expires_at=NULL WHERE account_id='social_facebook_page'",
    );
    await enqueueNativeCalendarSync(env);
    expect(sendBatch).toHaveBeenCalledWith([
      expect.objectContaining({ body: expect.objectContaining({ channel: "facebook" }) }),
    ]);
  });
  it("does not treat a Metricool record as direct access when a credential is absent", async () => {
    const { db, actor } = database();
    const env = fakeEnv(db);
    delete env.META_SOCIAL_PAGE_TOKEN;
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    const result = await inspectNativeConnection(env, "facebook", actor);
    expect(result).toMatchObject({ connected: false, error: "token_missing" });
    expect(request).not.toHaveBeenCalled();
    expect(
      (await readNativeCalendar(db)).accounts.find((a) => a.provider === "facebook"),
    ).toMatchObject({ status: "degraded", lastSyncedAt: null });
  });
  it("keeps verification separate from calendar imports, skips old posts and preserves successful imports on failure", async () => {
    const { db, sql, actor } = database();
    const env = fakeEnv(db);
    let broken = false;
    const responses = vi.fn(async (url: URL, init: RequestInit) => {
      expect(init.method).toBe("GET");
      if (url.pathname.endsWith("/me")) return Response.json({ id: "1154774271054604" });
      if (url.pathname.endsWith("/debug_token"))
        return Response.json({
          data: {
            is_valid: true,
            scopes: ["pages_manage_posts", "pages_show_list", "pages_read_engagement"],
          },
        });
      if (url.pathname.endsWith("/published_posts"))
        return Response.json(
          broken
            ? {}
            : {
                data: [
                  { id: "123", message: "Demo", created_time: new Date().toISOString() },
                  { id: "124", created_time: "2020-01-01T00:00:00Z" },
                ],
              },
        );
      if (url.pathname.endsWith("/scheduled_posts")) return Response.json({ data: [] });
      throw new Error("Unexpected request");
    });
    vi.stubGlobal("fetch", responses);
    expect((await inspectNativeConnection(env, "facebook", actor)).connected).toBe(true);
    const connection = () =>
      sql
        .prepare(
          "SELECT last_synced_at,error_code FROM social_api_connections WHERE account_id='social_facebook_page'",
        )
        .get();
    expect(connection()?.last_synced_at).toBeNull();
    for (let i = 0; i < 2; i++)
      expect(await syncNativeCalendar(env, "facebook", actor)).toEqual({
        published: 1,
        scheduled: 0,
      });
    const last = connection()?.last_synced_at;
    expect(last).toBeTruthy();
    expect(
      sql
        .prepare("SELECT COUNT(*) AS n FROM social_posts WHERE external_post_id IN ('123','124')")
        .get()?.n,
    ).toBe(1);
    broken = true;
    await expect(syncNativeCalendar(env, "facebook", actor)).rejects.toThrow(
      "provider_response_unreadable",
    );
    expect(connection()).toMatchObject({
      last_synced_at: last,
      error_code: "provider_response_unreadable",
    });
  });
  it("rejects unsafe and unsupported placements", () => {
    const example = draft();
    expect(
      nativeSocialDraftSchema.safeParse({ ...example, channel: "threads", format: "story" })
        .success,
    ).toBe(false);
    expect(
      nativeSocialDraftSchema.safeParse({
        ...example,
        media: [{ url: "https://evil.example/image.jpg", kind: "image" }],
      }).success,
    ).toBe(false);
    expect(nativeSocialDraftSchema.safeParse({ ...example, channel: "instagram" }).success).toBe(
      false,
    );
  });
  it("deduplicates identical revisions, preserves dual approval, publishes only once", async () => {
    const { db, sql, actor } = database();
    const env = fakeEnv(db);
    const input = draft();
    const one = await createNativeSocialDraft(env, input, actor);
    const two = await createNativeSocialDraft(env, input, actor);
    expect(two).toEqual(one);
    const mocked = vi.fn(async (url: URL, init: RequestInit) => {
      if (url.pathname.endsWith("/me"))
        return Response.json({ id: "1154774271054604", name: "Cutiuța Magică" });
      if (url.pathname.endsWith("/debug_token"))
        return Response.json({
          data: {
            is_valid: true,
            scopes: ["pages_manage_posts", "pages_show_list", "pages_read_engagement"],
          },
        });
      if (url.pathname.endsWith("/feed") && init.method === "POST")
        return Response.json({ id: "1154774271054604_123" });
      throw new Error("Unexpected request");
    });
    vi.stubGlobal("fetch", mocked);
    await processNativeSocial(env, one.postId);
    expect(mocked).not.toHaveBeenCalled();
    await approve(db, sql, one.approvalId, actor, "admin_dashboard");
    await processNativeSocial(env, one.postId);
    expect(mocked).not.toHaveBeenCalled();
    await approve(db, sql, one.approvalId, actor, "codex_conversation");
    await processNativeSocial(env, one.postId);
    await processNativeSocial(env, one.postId);
    expect(
      mocked.mock.calls.filter(
        ([url, init]) => url.pathname.endsWith("/feed") && init.method === "POST",
      ),
    ).toHaveLength(1);
    expect(
      sql.prepare("SELECT status,external_post_id FROM social_posts WHERE id=?").get(one.postId),
    ).toEqual({ status: "published", external_post_id: "1154774271054604_123" });
  });
  it("does not retry after an uncertain publish result", async () => {
    const { db, sql, actor } = database();
    const env = fakeEnv(db);
    const one = await createNativeSocialDraft(env, draft(), actor);
    await approve(db, sql, one.approvalId, actor, "admin_dashboard");
    await approve(db, sql, one.approvalId, actor, "codex_conversation");
    const mocked = vi.fn(async (url: URL, init: RequestInit) => {
      if (url.pathname.endsWith("/me"))
        return Response.json({ id: "1154774271054604", name: "Cutiuța Magică" });
      if (url.pathname.endsWith("/debug_token"))
        return Response.json({
          data: {
            is_valid: true,
            scopes: ["pages_manage_posts", "pages_show_list", "pages_read_engagement"],
          },
        });
      if (url.pathname.endsWith("/feed") && init.method === "POST")
        throw new Error("connection dropped");
      throw new Error("Unexpected request");
    });
    vi.stubGlobal("fetch", mocked);
    await processNativeSocial(env, one.postId);
    await processNativeSocial(env, one.postId);
    expect(
      mocked.mock.calls.filter(
        ([url, init]) => url.pathname.endsWith("/feed") && init.method === "POST",
      ),
    ).toHaveLength(1);
    expect(
      sql
        .prepare("SELECT status,error_code FROM provider_operations WHERE idempotency_key=?")
        .get(one.postId),
    ).toEqual({ status: "failed", error_code: "publication_uncertain" });
  });
  it("keeps drafts private and adds only published articles to both languages and discovery files", async () => {
    const { db, sql, actor } = database();
    sql.exec(readFileSync(resolve("cloudflare/d1/seed/0001_music_boxes.sql"), "utf8"));
    sql.exec(`UPDATE products SET status='active', storefront_state='available', published_at=CURRENT_TIMESTAMP WHERE slug='kitten';
      UPDATE product_variants SET inventory_policy='deny' WHERE product_id=(SELECT id FROM products WHERE slug='kitten');
      UPDATE inventory_levels SET on_hand_quantity=1,reserved_quantity=0,safety_stock_quantity=0 WHERE variant_id IN (SELECT id FROM product_variants WHERE product_id=(SELECT id FROM products WHERE slug='kitten'));`);
    expect((await listPublicCatalog(db)).find((p) => p.slug === "kitten")?.availability).toBe(
      "available",
    );
    const put = vi.fn(async () => null);
    const env = { DB: db, MEDIA: { put, delete: vi.fn(async () => {}) } } as unknown as Env;
    const makeCopy = (slug: string) => ({
      slug,
      title: "O poveste nouă",
      seoTitle: "O poveste nouă în Jurnal",
      description: "Povestea atelierului",
      summary: "Un rezumat",
      intro: "O introducere",
      heroAlt: "Un atelier",
      heroCaption: "Atelier",
      shareText: "Citește povestea",
      body: "## Primul capitol\n\nTextul articolului.",
      cta: {
        eyebrow: "Atelier",
        title: "Personalizare",
        text: "Descoperă atelierul",
        label: "Explorează",
      },
    });
    const data: JournalDraft = {
      theme: "atelier",
      tone: "workshop",
      cta: { kind: "workshop" },
      copy: { ro: makeCopy("poveste-de-test"), en: makeCopy("test-story") },
      sources: [],
      publish: false,
      rightsConfirmed: true,
    };
    const bytes = readFileSync("public/jurnal/partajare/jurnal-atelier.jpg");
    const photo = new File([bytes], "cover.jpg", { type: "image/jpeg" });
    const incomplete = { ...data, cta: { kind: "product" as const, productId: "" } };
    const saved = await saveJournalArticle(env, incomplete, actor, photo, photo);
    expect(await publishedJournal(db)).toEqual([]);
    await expect(
      saveJournalArticle(env, { ...incomplete, id: saved.id, revision: 1, publish: true }, actor),
    ).rejects.toThrow("destinație CTA");
    const productCta = { kind: "product" as const, productId: "kitten" };
    const variant = { ...data, id: saved.id, revision: 1, cta: productCta, publish: true };
    await saveJournalArticle(env, variant, actor);
    expect(journalCtaHref(productCta, "ro", await listPublicCatalog(db))).toBe(
      "/produs-cutiuta-muzicala-pisicuta-si-luna",
    );
    expect(journalCtaHref(productCta, "en", await listPublicCatalog(db))).toBe(
      "/en/music-box/pisicuta-si-luna",
    );
    sql.exec(
      "UPDATE inventory_levels SET on_hand_quantity=0,reserved_quantity=0,safety_stock_quantity=0 WHERE variant_id IN (SELECT id FROM product_variants WHERE product_id=(SELECT id FROM products WHERE slug='kitten'))",
    );
    const empty = await listPublicCatalog(db);
    expect(empty.find((p) => p.slug === "kitten")?.availability).toBe("out_of_stock");
    expect(journalCtaProblem(productCta, empty)).toBeNull();
    await saveJournalArticle(env, { ...variant, revision: 2 }, actor);
    sql.exec("UPDATE products SET status='archived' WHERE slug='kitten'");
    const retired = await listPublicCatalog(db);
    expect(journalCtaHref(productCta, "ro", retired)).toBeNull();
    expect(journalCtaHref(productCta, "en", retired)).toBeNull();
    expect(journalCtaProblem(productCta, retired)).toBeTruthy();
    expect(await publishedJournal(db)).toHaveLength(1);
    await expect(saveJournalArticle(env, { ...variant, revision: 3 }, actor)).rejects.toThrow(
      "destinație CTA",
    );
    await saveJournalArticle(
      env,
      { ...variant, revision: 3, cta: { kind: "service", serviceId: "corporate" } },
      actor,
    );
    const published = await publishedJournal(db);
    expect(published).toHaveLength(1);
    const sitemap = renderSitemap([], published);
    expect(sitemap).toContain("/jurnal/poveste-de-test");
    expect(sitemap).toContain("/en/journal/test-story");
    expect(renderGuideSitemap(published)).toContain("/en/journal/test-story");
    expect(renderLlmsTxt([], published)).toContain("/jurnal/poveste-de-test");
    await expect(
      saveJournalArticle(env, { ...data, id: saved.id, revision: 1, publish: true }, actor),
    ).rejects.toThrow();
  });
  it("checks webhook signature and deduplicates minimal receipts", async () => {
    const { db, sql } = database();
    const env = {
      DB: db,
      META_SOCIAL_WEBHOOK_SECRET: "secret-test",
      META_SOCIAL_WEBHOOK_VERIFY: "verify-test",
    } as unknown as CommerceEnv;
    const body = JSON.stringify({
      object: "page",
      entry: [
        {
          id: "1154774271054604",
          changes: [{ field: "feed", value: { message: "private payload" } }],
        },
      ],
    });
    const request = (signature: string) =>
      new Request("https://cutiutamagica.eu/api/v1/webhooks/meta-social", {
        method: "POST",
        body,
        headers: { "x-hub-signature-256": signature },
      });
    expect((await handleNativeSocialWebhook(request("sha256=" + "0".repeat(64)), env)).status).toBe(
      403,
    );
    const signed = "sha256=" + (await hmacHex("secret-test", body));
    expect((await handleNativeSocialWebhook(request(signed), env)).status).toBe(200);
    expect((await handleNativeSocialWebhook(request(signed), env)).status).toBe(200);
    expect(
      sql
        .prepare(
          "SELECT count(*) AS n,max(payload_json) AS payload FROM webhook_events WHERE provider='meta_social'",
        )
        .get(),
    ).toEqual({ n: 1, payload: null });
  });
});
