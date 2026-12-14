import { z } from "zod";
export const RECOVERY_CONSENT_VERSION = "magic-cart-recovery-v1";
export const RECOVERY_CONSENT_TEXT =
  "Vreau să-mi amintiți de cutiuțele alese. Sunt de acord să primesc până la 3 e-mailuri despre acest coș, care pot include și un beneficiu dedicat.";
export const recoveryTemplateSchema = z.object({
  enabled: z.boolean(),
  subject: z
    .string()
    .trim()
    .min(3)
    .max(160)
    .regex(/^[^\r\n]+$/),
  subjectEn: z
    .string()
    .trim()
    .min(3)
    .max(160)
    .regex(/^[^\r\n]+$/)
    .optional(),
  bodyEn: z.string().trim().min(20).max(6000).optional(),
  body: z.string().trim().min(20).max(6000),
});
export const recoverySettingsSchema = z
  .object({
    enabled: z.boolean().default(false),
    legalAcknowledged: z.boolean().default(false),
    retentionDays: z.number().int().min(4).max(30).default(14),
    dailyLimit: z.number().int().min(1).max(50).default(20),
    monthlyLimit: z.number().int().min(1).max(500).default(300),
    incentiveCostsVerified: z.boolean().default(false),
    incentiveBani: z.number().int().min(0).max(10000).default(0),
    minimumMarginBani: z.number().int().min(0).max(100000).default(3000),
    minimumMarginPercent: z.number().min(0).max(100).default(20),
    costReserveBani: z.number().int().min(0).max(100000).default(1500),
    stages: z
      .array(recoveryTemplateSchema)
      .length(3)
      .default([
        {
          enabled: true,
          subject: "Povestea ta muzicală te așteaptă.",
          body: "Bună, {{first_name}}!\n\nAm păstrat în coș {{product_names}}, ca să poți reveni când ai un moment de răgaz. Selecția ta este la un click distanță.\n\n{{selection_total}}\n\nO melodie pentru tine sau un dar pentru cineva drag — tu alegi cum continuă povestea.",
        },
        {
          enabled: true,
          subject: "Un mic dar. O melodie de păstrat.",
          body: "Bună, {{first_name}}!\n\nÎn selecția ta se află {{product_names}}. O cutiuță din lemn, o manivelă și câteva note: fără baterii, cu bucuria unui gest simplu.\n\nÎn paginile produselor poți asculta fragmentele reale și găsi părerile clienților, acolo unde au fost publicate. Livrăm prin curier sau la un easybox disponibil; costul exact apare înainte de comandă.\n\n{{selection_total}}\n\nAi o întrebare? Răspunde acestui e-mail și îți venim cu drag în ajutor.",
        },
        {
          enabled: false,
          subject: "Un mic beneficiu pentru povestea ta muzicală.",
          body: "Bună, {{first_name}}!\n\nDacă încă te gândești la {{product_names}}, am pregătit un beneficiu pentru această selecție:\n\n{{benefit}}\n\n{{selection_total}}\n\nAlege în ritmul tău. Acesta este ultimul mesaj din această serie, iar noi sperăm să găsești darul care îți spune ceva.",
        },
      ]),
  })
  .superRefine((s, ctx) => {
    if (s.enabled && !s.legalAcknowledged)
      ctx.addIssue({
        code: "custom",
        message: "Validează textele de consimțământ și confidențialitate înainte de activare.",
      });
    for (const t of s.stages) {
      const vars = [
        ...`${t.subject} ${t.body} ${t.subjectEn ?? ""} ${t.bodyEn ?? ""}`.matchAll(
          /{{\s*([^}]+)\s*}}/g,
        ),
      ].map((m) => m[1].trim());
      if (
        vars.some((v) => !["first_name", "product_names", "selection_total", "benefit"].includes(v))
      )
        ctx.addIssue({
          code: "custom",
          message: "Variabile permise: first_name, product_names, selection_total, benefit.",
        });
    }
  });
export type RecoverySettings = z.infer<typeof recoverySettingsSchema>;
export const RECOVERY_DELAYS = [3600, 86400, 259200] as const;
export function affordableRecoveryBenefit(
  merchandise: number,
  cost: number | null,
  amount: number,
  settings: Pick<
    RecoverySettings,
    "costReserveBani" | "minimumMarginBani" | "minimumMarginPercent"
  >,
) {
  if (cost === null || amount <= 0 || amount >= merchandise) return false;
  const remaining = merchandise - cost - settings.costReserveBani - amount;
  return (
    remaining >= settings.minimumMarginBani &&
    (remaining / (merchandise - amount)) * 100 >= settings.minimumMarginPercent
  );
}
