import {
  DEFAULT_LANDING_MUSIC,
  LANDING_MUSIC_PUBLIC,
  type LandingMusicTrack,
} from "@/lib/landing-music";

// The built-in track opens the sequence. Give the requested recording the
// next slot even if it is uploaded later. No preset enables a private track.
export async function readLandingMusic(db: D1Database): Promise<LandingMusicTrack[]> {
  const { results } = await db
    .prepare(
      `SELECT t.id,t.title,t.duration_seconds,s.fallback_enabled
       FROM landing_music_settings s LEFT JOIN landing_music_tracks t
         ON t.active=1 AND t.rights_confirmed=1 AND t.removed_at IS NULL WHERE s.id=1
       ORDER BY CASE WHEN lower(t.title) LIKE '%carol of the bells%' THEN 0 ELSE 1 END,t.created_at,t.id`,
    )
    .all<{
      id: string | null;
      title: string;
      duration_seconds: number;
      fallback_enabled: number;
    }>();
  const playlist = results[0]?.fallback_enabled === 1 ? [DEFAULT_LANDING_MUSIC] : [];
  for (const track of results) {
    if (track.id)
      playlist.push({
        id: track.id,
        title: track.title,
        duration: track.duration_seconds,
        url: LANDING_MUSIC_PUBLIC + "/" + track.id,
      });
  }
  return playlist;
}
