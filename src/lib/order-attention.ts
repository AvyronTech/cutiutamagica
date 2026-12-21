import { z } from "zod";
export const attentionSettingsSchema = z
  .object({
    dispatch_hours: z.number().int().min(1).max(2160).nullable(),
    invoice_hours: z.number().int().min(1).max(2160).nullable(),
    cod_hours: z.number().int().min(1).max(2160).nullable(),
  })
  .strict();
export type AttentionSettings = z.infer<typeof attentionSettingsSchema>;
export type OrderAttention = {
  kind: "dispatch" | "invoice" | "cod";
  since: string;
  state: "processing" | "failed" | "unconfirmed";
  evidence: string;
};
