export const LANDING_MUSIC_ADMIN = "/api/v1/admin/landing-music";
export const LANDING_MUSIC_PUBLIC = "/api/v1/landing/music";
export const LANDING_MUSIC_MAX_BYTES = 48_000_000;
export const LANDING_MUSIC_MAX_SECONDS = 180;

export type LandingMusicTrack = {
  id: string;
  title: string;
  url: string;
  duration: number;
};

export const DEFAULT_LANDING_MUSIC: LandingMusicTrack = {
  id: "ceas-de-poveste",
  title: "Ceas de poveste",
  url: "/audio/ceas-de-poveste.m4a",
  duration: 19.2,
};

export type LandingMusicAdminTrack = LandingMusicTrack & {
  active: boolean;
  rightsConfirmed: boolean;
  builtIn?: boolean;
  starts: number;
  listenedSeconds: number;
  listenedSessions: number;
  completed: number;
};

export function isLandingMusicId(id: string) {
  return id === DEFAULT_LANDING_MUSIC.id || /^[a-f0-9-]{36}$/.test(id);
}
