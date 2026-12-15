import { localMediaPreview, mediaApprovalSql } from "../media-policy";
import { authenticateAdminRequest } from "@/lib/admin-auth";
import { pcmWavDuration } from "@/lib/audio-clip";
import {
  storySceneSettingsBaseSchema,
  storySceneSettingsSchema,
  type StoryScenePublic,
} from "@/lib/story-scene";
import { servePrivateWav } from "../media-public";
import { boundedBytes, boundedJson } from "./bounded-json";

const adminPath = "/api/v1/admin/story-scene";
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "cache-control": "no-store" } });
const error = (message: string, status = 400) => json({ error: { message } }, status);
type Asset = { id: string; r2_key: string; duration_seconds: number; byte_size: number };
type Settings = {
  audio_asset_id: string | null;
  track_title: string;
  enabled: number;
  preview_enabled: number;
  scene_3d_enabled: number;
  rights_confirmed: number;
  version: number;
};

export async function handleStoryScene(request: Request, env: Env): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  const publicAudio = path.match(/^\/api\/v1\/story\/audio\/([a-f0-9-]{36})$/);
  const preview = path.match(/^\/api\/v1\/admin\/story-scene\/audio\/([a-f0-9-]{36})$/);
  const isAdmin = path === adminPath || path === `${adminPath}/audio` || !!preview;
  if (path !== "/api/v1/story/scene" && !publicAudio && !isAdmin) return null;
  try {
    if (!isAdmin) {
      if (request.method !== "GET" && request.method !== "HEAD")
        return error("Metodă nepermisă.", 405);
      const scene = await env.DB.prepare(
        `SELECT a.*,s.track_title,s.scene_3d_enabled FROM story_scene_settings s
          LEFT JOIN story_audio_assets a ON a.id=s.audio_asset_id
           AND ((s.enabled=1 AND s.rights_confirmed=1)${localMediaPreview(env) ? " OR s.preview_enabled=1" : ""})
          WHERE s.id='about'`,
      ).first<Asset & { track_title: string; scene_3d_enabled: number }>();
      const asset = scene?.id ? scene : null;
      if (publicAudio) {
        if (!asset || asset.id !== publicAudio[1]) return error("Fragment indisponibil.", 404);
        return await servePrivateWav(request, env, asset);
      }
      const data: StoryScenePublic = {
        scene3dEnabled: scene?.scene_3d_enabled !== 0,
        audio: asset
          ? {
              url: `/api/v1/story/audio/${asset.id}`,
              title: asset.track_title,
              duration: asset.duration_seconds,
            }
          : null,
      };
      if (!asset && request.method === "GET") {
        const clips = await env.DB.prepare(
          `SELECT pm.id FROM products p
          JOIN product_audio_config pac ON pac.product_id=p.id
          JOIN product_media pm ON pm.id=pac.media_id AND pm.product_id=p.id
          WHERE p.slug IN ('halloween','kitten','sunshine') AND p.status='active' AND p.published_at IS NOT NULL
            AND pac.public_enabled=1 AND pac.status='active' AND pm.status='active'
            AND pm.public_access=1 AND ${mediaApprovalSql("pm", localMediaPreview(env))}
          ORDER BY CASE p.slug WHEN 'halloween' THEN 0 WHEN 'kitten' THEN 1 ELSE 2 END`,
        ).all<{ id: string }>();
        if (clips.results.length)
          data.playlist = clips.results.map((clip) => ({ url: "/media/" + clip.id }));
      }
      return request.method === "HEAD"
        ? new Response(null, { headers: { "cache-control": "no-store" } })
        : json({ data });
    }
    const read = request.method === "GET" || request.method === "HEAD";
    const admin = await authenticateAdminRequest(
      request,
      env,
      read ? "integrations.read" : "integrations.write",
    );
    if (read && preview) {
      const asset = await env.DB.prepare("SELECT * FROM story_audio_assets WHERE id=?1")
        .bind(preview[1])
        .first<Asset>();
      return asset
        ? await servePrivateWav(request, env, asset)
        : error("Fragment inexistent.", 404);
    }
    if (request.method === "GET" && path === adminPath) {
      const settings = await env.DB.prepare(
        "SELECT * FROM story_scene_settings WHERE id='about'",
      ).first<Settings>();
      if (!settings) return error("Configurarea nu este disponibilă.", 503);
      const [assets, statistics] = await Promise.all([
        env.DB.prepare(
          "SELECT id,duration_seconds AS duration,created_at AS createdAt FROM story_audio_assets ORDER BY created_at DESC",
        ).all(),
        env.DB.prepare(
          `SELECT
          COALESCE(SUM(CASE WHEN event_name='page_view' AND path='/despre-cutiuta' THEN event_count ELSE 0 END),0) AS viewsRo,
          COALESCE(SUM(CASE WHEN event_name='page_view' AND path='/en/how-a-music-box-works' THEN event_count ELSE 0 END),0) AS viewsEn,
          COALESCE(SUM(CASE WHEN event_name='audio_play' THEN event_count ELSE 0 END),0) AS plays
          FROM growth_event_daily
          WHERE event_day>=date('now','-29 days') AND event_name IN ('page_view','audio_play')
            AND path IN ('/despre-cutiuta','/en/how-a-music-box-works')`,
        ).first(),
      ]);
      return json({
        data: {
          developmentPreview: localMediaPreview(env),
          settings: {
            assetId: settings.audio_asset_id,
            title: settings.track_title,
            enabled: !!settings.enabled || (localMediaPreview(env) && !!settings.preview_enabled),
            scene3dEnabled: !!settings.scene_3d_enabled,
            rightsConfirmed: !!settings.rights_confirmed,
            version: settings.version,
          },
          assets: assets.results,
          statistics,
        },
      });
    }
    if (request.headers.get("origin") !== new URL(request.url).origin)
      return error("Origine nepermisă.", 403);
    if (request.method === "POST" && path === `${adminPath}/audio`) {
      if (request.headers.get("content-type") !== "audio/wav")
        return error("Încarcă un fragment WAV pregătit de editor.", 415);
      const bytes = await boundedBytes(request, 3_000_000);
      const duration = pcmWavDuration(bytes.subarray(0, 44), bytes.byteLength);
      if (duration === null || duration < 15 || duration > 30)
        return error("Fragmentul trebuie să fie PCM WAV, între 15 și 30 de secunde.");
      const id = crypto.randomUUID(),
        key = `story-audio/${id}.wav`,
        now = new Date().toISOString();
      const stored = await env.MEDIA.put(key, bytes, {
        httpMetadata: { contentType: "audio/wav" },
      });
      if (!stored) return error("Fragmentul nu a putut fi stocat. Reîncearcă.", 503);
      try {
        await env.DB.batch([
          env.DB.prepare(
            "INSERT INTO story_audio_assets(id,r2_key,duration_seconds,byte_size,created_by,created_at) VALUES(?1,?2,?3,?4,?5,?6)",
          ).bind(id, key, duration, bytes.byteLength, admin.id, now),
          env.DB.prepare(
            "INSERT INTO business_activity(id,actor_id,action,entity_id,created_at) VALUES(?1,?2,'story.audio.uploaded',?3,?4)",
          ).bind(crypto.randomUUID(), admin.id, id, now),
        ]);
      } catch (e) {
        await env.MEDIA.delete(key);
        throw e;
      }
      return json({ data: { id } }, 201);
    }
    if (request.method !== "PUT" || path !== adminPath) return error("Metodă nepermisă.", 405);
    const parsed = (
      localMediaPreview(env)
        ? storySceneSettingsBaseSchema.refine((v) => !v.enabled || !!v.assetId)
        : storySceneSettingsSchema
    ).safeParse(await boundedJson(request, 4096));
    if (!parsed.success)
      return error("Alege fragmentul, completează titlul și confirmă drepturile pentru activare.");
    const s = parsed.data;
    if (s.assetId) {
      const asset = await env.DB.prepare("SELECT * FROM story_audio_assets WHERE id=?1")
        .bind(s.assetId)
        .first<Asset>();
      if (!asset || !(await env.MEDIA.head(asset.r2_key)))
        return error("Fragmentul ales nu este disponibil.", 409);
    }
    const now = new Date().toISOString();
    const saved = await env.DB.batch([
      env.DB.prepare(
        "UPDATE story_scene_settings SET audio_asset_id=?1,track_title=?2,enabled=?3,rights_confirmed=?4,version=version+1,updated_by=?5,updated_at=?6,preview_enabled=?8,scene_3d_enabled=COALESCE(?9,scene_3d_enabled) WHERE id='about' AND version=?7",
      ).bind(
        s.assetId,
        s.title,
        Number(s.enabled && s.rightsConfirmed),
        Number(s.rightsConfirmed),
        admin.id,
        now,
        s.expectedVersion,
        Number(localMediaPreview(env) && s.enabled && !s.rightsConfirmed),
        s.scene3dEnabled === undefined ? null : Number(s.scene3dEnabled),
      ),
      env.DB.prepare(
        "INSERT INTO business_activity(id,actor_id,action,entity_id,created_at) SELECT ?1,?2,'story.scene.saved','about',?3 WHERE changes()=1",
      ).bind(crypto.randomUUID(), admin.id, now),
    ]);
    if (!saved[0].meta.changes)
      return error(
        "Alt administrator a modificat scena. Reîncarcă setările înainte de salvare.",
        409,
      );
    return json({ data: { saved: true } });
  } catch (e) {
    const code = e && typeof e === "object" && "statusCode" in e ? Number(e.statusCode) : 500;
    return error(
      code === 401 || code === 403
        ? "Acces nepermis."
        : code === 413
          ? "Fragmentul este prea mare."
          : "Scena nu este disponibilă momentan.",
      code,
    );
  }
}
