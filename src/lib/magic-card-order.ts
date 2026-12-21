import { z } from "zod";
import { CARD_TEMPLATES, type CardState } from "@/features/magic/card-render";
import { cleanInput } from "@/features/magic/message-engine";

export const MAGIC_CARD_ID = "magic-personalised-card" as const;
export const MAGIC_CARD_PRICE_BANI = 4500;
export const MAGIC_CARD_SKU = "CM-MAGIC-CARD-A6";
// The largest possible cart has forty bounded cards. All endpoints accepting cart lines use this limit.
export const CART_WITH_ARTWORK_MAX_BYTES = 192_000;
const plain = (max: number) =>
  z
    .string()
    .max(max)
    .refine((value) => cleanInput(value, max) === value);
export const printableCardSchema = z
  .object({
    template: z
      .string()
      .refine((value) => CARD_TEMPLATES.some((template) => template.id === value)),
    palette: z.number().int().min(0).max(2),
    format: z.literal("a6"),
    recipient: plain(40),
    title: plain(60),
    message: plain(600),
    signature: plain(40),
    font: z.enum(["serif", "italic", "sans"]),
    scale: z.number().min(0.7).max(1.4),
    color: z.string().regex(/^(?:|#[0-9a-fA-F]{6})$/),
    align: z.enum(["left", "center", "right"]),
    position: z.enum(["top", "middle", "bottom"]),
    autoFit: z.boolean(),
  })
  .strict()
  .refine(
    (state) => Boolean(state.message.trim() || state.title.trim()),
    "Felicitarea are nevoie de un mesaj sau titlu.",
  );
export type PrintableCard = z.infer<typeof printableCardSchema>;
export type UnitCard = { unit: number; card: PrintableCard };
export function printableCard(state: CardState) {
  return printableCardSchema.safeParse(state);
}
export const unitCardSchema = z
  .object({ unit: z.number().int().min(0).max(4), card: printableCardSchema })
  .strict();
