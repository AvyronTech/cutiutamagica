import { z } from "zod";
export const voteCandidateSchema = z
  .object({
    id: z.string().regex(/^magic-vote-[1-3]$/),
    title_ro: z.string().trim().min(2).max(80),
    title_en: z.string().trim().min(2).max(80),
    description_ro: z.string().trim().max(180),
    description_en: z.string().trim().max(180),
    image_url: z
      .string()
      .max(500)
      .regex(
        /^(?:\/(?:brand|products|produse|scenes)\/[a-zA-Z0-9_./-]+\.(?:webp|png|jpe?g|avif)|\/media\/[a-zA-Z0-9_-]{1,120})$/,
      )
      .refine((v) => !v.includes("..")),
    status: z.enum(["draft", "active", "closed"]),
    position: z.number().int().min(1).max(3),
    version: z.number().int().positive(),
  })
  .superRefine((v, c) => {
    if (v.status === "active" && (v.description_ro.length < 8 || v.description_en.length < 8))
      c.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Completează descrierile RO și EN înainte de activare.",
      });
    if (v.status === "active" && v.image_url.includes("/brand/music-box-universal"))
      c.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Înlocuiește imaginea universală înainte de activarea votării.",
      });
  });
export type VoteCandidate = z.infer<typeof voteCandidateSchema> & { votes: number };

export type PublicVoteCandidate = Omit<VoteCandidate, "version">;
export type AdminVoteCandidate = VoteCandidate & {
  votes_7d: number;
  votes_30d: number;
  last_vote_at: string | null;
  subscriptions?: number;
  notifications_sent?: number;
  notifications_pending?: number;
  notifications_review?: number;
  activated_at?: string | null;
  notification_product_id?: string | null;
};
