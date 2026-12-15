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

export type LandingMusicAdminTrack = Omit<LandingMusicTrack, "url"> & {
  active: boolean;
  rightsConfirmed: boolean;
};
