import { z } from "zod";
import { authenticateAdminRequest } from "@/lib/admin-auth";
import { pcmWavDuration } from "@/lib/audio-clip";
import {
  DEFAULT_LANDING_MUSIC,
  LANDING_MUSIC_ADMIN,
  LANDING_MUSIC_MAX_BYTES,
  LANDING_MUSIC_MAX_SECONDS,
  LANDING_MUSIC_PUBLIC,
  type LandingMusicTrack,
  type LandingMusicAdminTrack,
} from "@/lib/landing-music";
import { servePrivateWav } from "../media-public";
import { boundedJson, firstBytes, r2UploadStream } from "./bounded-json";

const json = (data: unknown, status = 200) =>
  Response.json({ data }, { status, headers: { "cache-control": "no-store" } });
const problem = (message: string, status: number) =>
  Response.json({ error: { message } }, { status, headers: { "cache-control": "no-store" } });

type Track = {
  id: string;
  title: string;
  duration_seconds: number;
  r2_key: string;
  byte_size: number;
  active: number;
  rights_confirmed: number;
};
const titleSchema = z.string().trim().min(1).max(120);
const actionSchema = z.discriminatedUnion("active", [
  z.object({
    id: z.union([z.uuid(), z.literal(DEFAULT_LANDING_MUSIC.id)]),
    active: z.literal(true),
    rightsConfirmed: z.literal(true),
  }),
  z.object({
    id: z.union([z.uuid(), z.literal(DEFAULT_LANDING_MUSIC.id)]),
    active: z.literal(false),
  }),
]);
const audioId = /^[a-f0-9-]{36}$/;

export async function readLandingMusic(db: D1Database): Promise<LandingMusicTrack | null> {
  const track = await db
    .prepare(
      `SELECT t.id,t.title,t.duration_seconds,s.fallback_enabled
       FROM landing_music_settings s LEFT JOIN landing_music_tracks t
         ON t.active=1 AND t.rights_confirmed=1 AND t.removed_at IS NULL WHERE s.id=1`,
    )
    .first<Pick<Track, "id" | "title" | "duration_seconds"> & { fallback_enabled: number }>();
  return track?.id
    ? {
        id: track.id,
        title: track.title,
        duration: track.duration_seconds,
        url: `${LANDING_MUSIC_PUBLIC}/${track.id}`,
      }
    : track?.fallback_enabled === 1
      ? DEFAULT_LANDING_MUSIC
      : null;
}

async function upload(request: Request, env: Env, actor: string, title: string) {
  const size = Number(request.headers.get("content-length"));
  if (request.headers.get("content-type") !== "audio/wav")
    return problem("Încarcă fragmentul WAV pregătit în editor.", 415);
  if (!Number.isSafeInteger(size) || size < 44 || !request.body)
    return problem("Fișierul audio este incomplet.", 400);
  if (size > LANDING_MUSIC_MAX_BYTES) return problem("Fragmentul depășește 48 MB.", 413);

  const [signatureStream, fileStream] = request.body.tee();
  const header = await firstBytes(signatureStream, 44);
  const duration = pcmWavDuration(header, size, 24);
  if (duration === null || duration < 15 || duration > LANDING_MUSIC_MAX_SECONDS) {
    await fileStream.cancel();
    return problem("Fragmentul trebuie să fie WAV PCM 24-bit și să dureze 15–180 secunde.", 400);
  }

  const id = crypto.randomUUID();
  const key = `landing-music/${id}.wav`;
  const now = new Date().toISOString();
  const stored = await env.MEDIA.put(key, r2UploadStream(fileStream, size), {
    httpMetadata: { contentType: "audio/wav" },
  });
  if (!stored) return problem("Fișierul nu a putut fi stocat.", 503);
  try {
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO landing_music_tracks(id,title,r2_key,duration_seconds,byte_size,created_by,created_at) VALUES(?1,?2,?3,?4,?5,?6,?7)",
      ).bind(id, title, key, duration, size, actor, now),
      env.DB.prepare(
        "INSERT INTO business_activity(id,actor_id,action,entity_id,created_at) VALUES(?1,?2,'landing_music.uploaded',?3,?4)",
      ).bind(crypto.randomUUID(), actor, id, now),
    ]);
  } catch (error) {
    await env.MEDIA.delete(key);
    throw error;
  }
  return json({ id }, 201);
}

export async function handleLandingMusic(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  const admin =
    url.pathname === LANDING_MUSIC_ADMIN || url.pathname.startsWith(LANDING_MUSIC_ADMIN + "/");
  const prefix = admin ? LANDING_MUSIC_ADMIN : LANDING_MUSIC_PUBLIC;
  if (!admin && !url.pathname.startsWith(prefix + "/")) return null;

  const id = url.pathname.slice(prefix.length + 1);
  const read = request.method === "GET" || request.method === "HEAD";
  try {
    if (!admin) {
      if (!read) return problem("Metodă nepermisă.", 405);
      if (!audioId.test(id)) return problem("Melodia este indisponibilă.", 404);
      const track = await env.DB.prepare(
        "SELECT r2_key,byte_size FROM landing_music_tracks WHERE id=?1 AND active=1 AND rights_confirmed=1 AND removed_at IS NULL",
      )
        .bind(id)
        .first<Track>();
      return track
        ? await servePrivateWav(request, env, track)
        : problem("Melodia este indisponibilă.", 404);
    }

    const actor = await authenticateAdminRequest(
      request,
      env,
      read ? "integrations.read" : "integrations.write",
    );
    if (read && audioId.test(id)) {
      const track = await env.DB.prepare(
        "SELECT r2_key,byte_size FROM landing_music_tracks WHERE id=?1 AND removed_at IS NULL",
      )
        .bind(id)
        .first<Track>();
      return track
        ? await servePrivateWav(request, env, track)
        : problem("Melodia este indisponibilă.", 404);
    }
    if (!id && request.method === "GET") {
      const days = [7, 30, 90].includes(Number(url.searchParams.get("days")))
        ? Number(url.searchParams.get("days"))
        : 30;
      const [tracks, metrics, active] = await Promise.all([
        env.DB.prepare(
          "SELECT id,title,duration_seconds,active,rights_confirmed FROM landing_music_tracks WHERE removed_at IS NULL ORDER BY active DESC,created_at DESC LIMIT 100",
        ).all<Track>(),
        env.DB.prepare(
          `SELECT track_id AS id,SUM(starts) AS starts,SUM(listened_seconds) AS listenedSeconds,
          SUM(listened_sessions) AS listenedSessions,SUM(completed) AS completed FROM landing_music_daily
          WHERE event_day>=date('now',?1) GROUP BY track_id`,
        )
          .bind(`-${days - 1} days`)
          .all<
            Pick<
              LandingMusicAdminTrack,
              "id" | "starts" | "listenedSeconds" | "listenedSessions" | "completed"
            >
          >(),
        readLandingMusic(env.DB),
      ]);
      const byTrack = new Map(metrics.results.map(({ id, ...stats }) => [id, stats]));
      const stats = (id: string) =>
        byTrack.get(id) ?? { starts: 0, listenedSeconds: 0, listenedSessions: 0, completed: 0 };
      return json([
        {
          ...DEFAULT_LANDING_MUSIC,
          ...stats(DEFAULT_LANDING_MUSIC.id),
          active: active?.id === DEFAULT_LANDING_MUSIC.id,
          rightsConfirmed: true,
          builtIn: true,
        },
        ...tracks.results.map((track) => ({
          ...stats(track.id),
          id: track.id,
          title: track.title,
          duration: track.duration_seconds,
          url: `${LANDING_MUSIC_ADMIN}/${track.id}`,
          active: Boolean(track.active),
          rightsConfirmed: Boolean(track.rights_confirmed),
        })),
      ]);
    }
    if (request.headers.get("origin") !== url.origin) return problem("Origine nepermisă.", 403);
    if (request.method === "DELETE" && audioId.test(id)) {
      const track = await env.DB.prepare("SELECT r2_key FROM landing_music_tracks WHERE id=?1")
        .bind(id)
        .first<Track>();
      if (!track) return problem("Melodia este indisponibilă.", 404);
      const now = new Date().toISOString();
      await env.DB.batch([
        env.DB.prepare(
          "UPDATE landing_music_settings SET fallback_enabled=0 WHERE id=1 AND EXISTS(SELECT 1 FROM landing_music_tracks WHERE id=?1 AND active=1)",
        ).bind(id),
        env.DB.prepare(
          "UPDATE landing_music_tracks SET active=0,removed_at=?2 WHERE id=?1 AND removed_at IS NULL",
        ).bind(id, now),
        env.DB.prepare(
          `INSERT INTO business_activity(id,actor_id,action,entity_id,created_at)
          SELECT ?1,?2,'landing_music.removed',?3,?4 WHERE changes()=1`,
        ).bind(crypto.randomUUID(), actor.id, id, now),
      ]);
      await env.MEDIA.delete(track.r2_key);
      return json({ saved: true });
    }
    if (!id && request.method === "POST") {
      const title = titleSchema.safeParse(url.searchParams.get("title"));
      return title.success
        ? await upload(request, env, actor.id, title.data)
        : problem("Completează titlul melodiei.", 400);
    }
    if (id || request.method !== "PUT") return problem("Metodă nepermisă.", 405);

    const change = actionSchema.safeParse(await boundedJson(request, 4096));
    if (!change.success) return problem("Alege o melodie și confirmă drepturile de redare.", 400);
    const { id: selected, active } = change.data;
    const builtIn = selected === DEFAULT_LANDING_MUSIC.id;
    const track = builtIn
      ? null
      : await env.DB.prepare(
          "SELECT r2_key FROM landing_music_tracks WHERE id=?1 AND removed_at IS NULL",
        )
          .bind(selected)
          .first<Track>();
    if (!builtIn && (!track || (active && !(await env.MEDIA.head(track.r2_key)))))
      return problem("Fișierul audio nu este disponibil.", 404);
    const update = builtIn
      ? [
          ...(active
            ? [env.DB.prepare("UPDATE landing_music_tracks SET active=0 WHERE active=1")]
            : []),
          env.DB.prepare("UPDATE landing_music_settings SET fallback_enabled=?1 WHERE id=1").bind(
            Number(active),
          ),
        ]
      : active
        ? [
            env.DB.prepare(
              "UPDATE landing_music_tracks SET active=0 WHERE active=1 AND id<>?1 AND EXISTS(SELECT 1 FROM landing_music_tracks WHERE id=?1 AND removed_at IS NULL)",
            ).bind(selected),
            env.DB.prepare(
              "UPDATE landing_music_tracks SET active=1,rights_confirmed=1 WHERE id=?1 AND removed_at IS NULL",
            ).bind(selected),
          ]
        : [
            env.DB.prepare(
              "UPDATE landing_music_settings SET fallback_enabled=0 WHERE id=1 AND EXISTS(SELECT 1 FROM landing_music_tracks WHERE id=?1 AND active=1)",
            ).bind(selected),
            env.DB.prepare("UPDATE landing_music_tracks SET active=0 WHERE id=?1").bind(selected),
          ];
    await env.DB.batch([
      ...update,
      env.DB.prepare(
        "INSERT INTO business_activity(id,actor_id,action,entity_id,created_at) VALUES(?1,?2,?3,?4,?5)",
      ).bind(
        crypto.randomUUID(),
        actor.id,
        active ? "landing_music.activated" : "landing_music.disabled",
        selected,
        new Date().toISOString(),
      ),
    ]);
    return json({ saved: true });
  } catch (error) {
    const status =
      error && typeof error === "object" && "statusCode" in error ? Number(error.statusCode) : 500;
    return problem(
      status === 401 || status === 403
        ? "Acces nepermis."
        : "Melodia nu poate fi gestionată momentan.",
      status,
    );
  }
}
