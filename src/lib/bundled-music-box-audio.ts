import { workshopPreviewAudioPath } from "./melody-title";

export const archiveAudioPaths = {
  "la-casa-de-papel": "/audio/arhiva/la-casa-de-papel.m4a",
  "star-wars": "/audio/arhiva/star-wars.m4a",
  "craciunul-de-altadata": "/audio/arhiva/craciunul-de-altadata.m4a",
} as const;

export const bundledMusicBoxAudioPaths: ReadonlySet<string> = new Set([
  workshopPreviewAudioPath,
  ...Object.values(archiveAudioPaths),
]);
