import { z } from "zod";
const text = (max: number) => z.string().trim().min(1).max(max);
const slug = z
  .string()
  .trim()
  .min(3)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const copy = z.object({
  slug,
  title: text(120),
  seoTitle: text(120),
  description: text(220),
  summary: text(240),
  intro: text(1000),
  heroAlt: text(240),
  heroCaption: text(300),
  shareText: text(500),
  body: text(25000),
  cta: z.object({ eyebrow: text(100), title: text(120), text: text(400), label: text(90) }),
});
export const journalDraftSchema = z
  .object({
    id: z.string().uuid().optional(),
    revision: z.number().int().positive().optional(),
    theme: z.enum(["povesti", "atelier", "magazin", "colectii"]),
    tone: z.enum(["winter", "kitten", "sunshine", "workshop", "delivery", "pumpkin"]),
    cta: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("product"), productId: z.string().trim().max(100) }),
      z.object({ kind: z.literal("workshop") }),
      z.object({ kind: z.literal("delivery") }),
      z.object({ kind: z.literal("service"), serviceId: z.string().trim().max(100) }),
    ]),
    copy: z.object({ ro: copy, en: copy }),
    sources: z
      .array(
        z.object({
          url: z
            .string()
            .url()
            .refine((v) => new URL(v).protocol === "https:"),
          label: text(150),
        }),
      )
      .max(12)
      .default([]),
    publish: z.boolean(),
    rightsConfirmed: z.literal(true),
  })
  .strict();
export type JournalDraft = z.infer<typeof journalDraftSchema>;
