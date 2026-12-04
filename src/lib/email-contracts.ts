import { z } from "zod";

const brandedAddress = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase())
  .refine((value) => value.endsWith("@cutiutamagica.eu"), {
    message: "Adresa expeditorului trebuie să folosească domeniul cutiutamagica.eu.",
  });

const contactAddress = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());

export const emailSettingsSchema = z.object({
  provider: z.enum(["cloudflare_email", "resend"]).default("cloudflare_email"),
  senderName: z.string().trim().min(2).max(80).default("Cutiuța Magică"),
  defaultFromEmail: brandedAddress.default("contact@cutiutamagica.eu"),
  ordersFromEmail: brandedAddress.default("comenzi@cutiutamagica.eu"),
  returnsFromEmail: brandedAddress.default("contact@cutiutamagica.eu"),
  partnersFromEmail: brandedAddress.default("contact@cutiutamagica.eu"),
  replyToEmail: contactAddress.default("contact@cutiutamagica.eu"),
  inboundAddress: brandedAddress.default("contact@cutiutamagica.eu"),
  forwardingTarget: contactAddress.default("cutiutamagicaofficial@gmail.com"),
  orderNotificationEmail: contactAddress.default("cutiutamagicaofficial@gmail.com"),
  customerEmailsEnabled: z.boolean().default(true),
  partnerEmailsEnabled: z.boolean().default(false),
});

export type EmailSettings = z.infer<typeof emailSettingsSchema>;

export const emailTemplateCodeSchema = z.enum([
  "order_confirmation",
  "order_owner_notification",
  "order_shipped",
  "order_review",
  "return_acknowledgement",
  "return_owner_notification",
]);
export type EmailTemplateCode = z.infer<typeof emailTemplateCodeSchema>;

export const emailTemplateInputSchema = z.object({
  code: emailTemplateCodeSchema,
  enabled: z.boolean(),
  subjectTemplate: z.string().trim().min(3).max(180),
  textTemplate: z.string().trim().min(10).max(10_000),
});

export const partnerContactInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  company: z.string().trim().max(160).default(""),
  email: contactAddress,
  notes: z.string().trim().max(1_000).default(""),
});

export const partnerMessageSchema = z.object({
  contactId: z.string().uuid(),
  subject: z.string().trim().min(3).max(180),
  message: z.string().trim().min(10).max(10_000),
});

export const emailTestSchema = z.object({
  channel: z.enum(["default", "orders", "returns", "partners"]),
  resendOnly: z.boolean().default(false),
});

export type EmailChannel = z.infer<typeof emailTestSchema>["channel"];

export const allowedTemplateVariables: Record<EmailTemplateCode, string[]> = {
  order_confirmation: ["customer_name", "order_number", "total", "listening_note"],
  order_owner_notification: ["order_number", "total", "details"],
  order_shipped: ["customer_name", "order_number", "delivery_note"],
  order_review: ["customer_name", "order_number", "listening_note"],
  return_acknowledgement: ["customer_name", "return_number"],
  return_owner_notification: ["return_number", "order_number", "request_type", "customer_name"],
};
