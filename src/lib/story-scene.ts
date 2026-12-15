import { z } from "zod";

export const storySceneSettingsBaseSchema = z.object({
  assetId: z.string().uuid().nullable(),
  title: z.string().trim().min(1).max(100),
  enabled: z.boolean(),
  scene3dEnabled: z.boolean().optional(),
  rightsConfirmed: z.boolean(),
  expectedVersion: z.number().int().positive(),
});
export const storySceneSettingsSchema = storySceneSettingsBaseSchema.refine(
  (v) => !v.enabled || (v.assetId && v.rightsConfirmed),
  {
    message: "Alege fragmentul și confirmă drepturile de difuzare înainte de activare.",
  },
);
export type StoryScenePublic = {
  scene3dEnabled?: boolean;
  playlist?: { url: string }[];
  audio: { url: string; title: string; duration: number } | null;
};
export type StorySceneAdmin = {
  developmentPreview?: boolean;
  settings: {
    assetId: string | null;
    title: string;
    enabled: boolean;
    scene3dEnabled: boolean;
    rightsConfirmed: boolean;
    version: number;
  };
  assets: Array<{ id: string; duration: number; createdAt: string }>;
  statistics: { viewsRo: number; viewsEn: number; plays: number };
};
