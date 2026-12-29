import { z } from "zod";
export const preferenceAction = z
  .object({
    accountId: z.string().min(1).max(200),
    revision: z.string().max(200),
    action: z.enum(["subscribe", "unsubscribe", "later", "decline"]),
  })
  .strict();
export type PreferenceAction = z.infer<typeof preferenceAction>["action"];
export type SubscriberState = "pending" | "active" | "unsubscribed" | "bounced" | "complained";
export type Preference = {
  status: SubscriberState | "none";
  prompt: boolean;
  revision: string;
  accountId: string;
};
export const newsletterSearch = z
  .object({
    filter: z.enum(["active", "pending", "unsubscribed", "blocked", "all"]),
    search: z.string().trim().max(120),
    page: z.number().int().min(1).max(100000),
  })
  .strict();
export type NewsletterSearch = z.infer<typeof newsletterSearch>;
export const pageSize = 20;
