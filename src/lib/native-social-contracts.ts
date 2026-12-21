import { z } from "zod";

export const nativeChannels = ["facebook", "instagram", "threads"] as const;
export type NativeChannel = (typeof nativeChannels)[number];
export const officialSocial = {
  facebook: {
    accountId: "social_facebook_page",
    remoteId: "1154774271054604",
    label: "Cutiuța Magică",
  },
  instagram: {
    accountId: "social_instagram_business",
    remoteId: "17841421482828090",
    label: "cutiutamagicaofficial",
  },
  threads: { accountId: "social_threads_business", remoteId: null, label: "cutiutamagicaofficial" },
} as const;

// URLs are limited to our own public media. API credentials and private URLs never travel with a draft.
export const publicSocialMedia = z
  .string()
  .max(512)
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        url.origin === "https://cutiutamagica.eu" &&
        !url.search &&
        !url.hash &&
        !url.username &&
        !url.password &&
        /^\/(?:media\/[\w-]+|(?:produse|editorial|jurnal|partajare|scenes|social)\/[\w./-]+\.(?:jpg|jpeg|png|mp4))$/i.test(
          url.pathname,
        )
      );
    } catch {
      return false;
    }
  }, "Selectează un fișier public din magazin, JPEG/PNG sau MP4.");

export const nativeSocialDraftSchema = z
  .object({
    channel: z.enum(nativeChannels),
    format: z.enum(["post", "story", "reel", "video", "carousel"]),
    caption: z.string().trim().max(2200),
    media: z
      .array(
        z.object({
          url: publicSocialMedia,
          kind: z.enum(["image", "video"]),
          alt: z.string().trim().max(300).default(""),
        }),
      )
      .max(10),
    scheduledAt: z.string().datetime({ offset: true }),
    confirmedMediaRights: z.literal(true),
  })
  .strict()
  .superRefine((value, ctx) => {
    const { channel, format, media, caption } = value;
    const bad = (message: string) => ctx.addIssue({ code: "custom", message });
    if (!caption && !media.length) bad("Adaugă text sau o imagine.");
    if (channel === "threads" && (caption.length > 500 || format === "story" || format === "reel"))
      bad("Threads acceptă postări, videoclipuri și carusele, cu text de cel mult 500 caractere.");
    if (channel === "instagram" && !media.length) bad("Instagram necesită material vizual.");
    if (format === "carousel") {
      if (media.length < 2) bad("Caruselul necesită cel puțin două materiale.");
      if (channel === "facebook" && media.some((m) => m.kind !== "image"))
        bad("Caruselul Facebook din acest flux folosește imagini.");
    } else if (media.length > 1) bad("Alege un singur material pentru acest format.");
    if ((format === "video" || format === "reel") && media[0]?.kind !== "video")
      bad("Alege un MP4 pentru video sau Reel.");
    if (format === "story" && (!media.length || caption))
      bad("Story folosește un singur material cu textul integrat în imagine sau video.");
  });
export type NativeSocialDraft = z.infer<typeof nativeSocialDraftSchema>;
