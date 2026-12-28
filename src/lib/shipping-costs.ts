import { z } from "zod";
export const easyboxPack = { size: 5, unitBani: 1199 } as const;
export const shippingCostInput = z.object({
  id: z.string().uuid(),
  version: z.number().int().min(0),
  shipmentId: z.string().max(128),
  samedayPack: z
    .string()
    .trim()
    .normalize("NFKC")
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9._/-]{1,79}$/)
    .optional(),
  supplier: z.string().trim().min(2).max(120),
  service: z.string().trim().min(2).max(160),
  leg: z.enum(["outbound", "return", "pickup", "cod", "other"]),
  origin: z.string().trim().min(2).max(200),
  destination: z.string().trim().min(2).max(200),
  amountBani: z.number().int().min(0).max(100_000_000),
  direction: z.enum(["debit", "credit"]),
  documentReference: z.string().trim().min(2).max(160),
  documentLine: z.string().trim().min(1).max(80),
  documentId: z.string().trim().max(128),
  occurredOn: z.string().date(),
  note: z.string().trim().max(1000),
});
export const shippingLegLabels = {
  outbound: "Expediere",
  return: "Retur",
  pickup: "Preluare / predare",
  cod: "Serviciu ramburs",
  other: "Alt serviciu",
};
export type ShippingCostInput = z.infer<typeof shippingCostInput>;
