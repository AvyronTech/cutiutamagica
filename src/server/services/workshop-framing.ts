import { z } from "zod";
import { workshopCropSize } from "@/lib/workshop";

export const workshopFramingSchema = z
  .object({
    x: z.number().min(-1).max(1),
    y: z.number().min(-1).max(1),
    zoom: z.number().min(1).max(4),
    angle: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
    sourceWidth: z.number().int().min(1).max(12_000),
    sourceHeight: z.number().int().min(1).max(12_000),
  })
  .strict()
  .refine((value) => value.sourceWidth * value.sourceHeight <= 32_000_000);

export function matchesWorkshopFraming(
  image: { width: number; height: number },
  widthMm: number,
  heightMm: number,
  framing?: z.infer<typeof workshopFramingSchema> | null,
) {
  if (
    Math.abs(image.width / image.height / (widthMm / heightMm) - 1) > 0.012 ||
    Math.min(image.width / widthMm, image.height / heightMm) * 25.4 < 80
  )
    return false;
  if (!framing) return true;
  const expected = workshopCropSize(framing, widthMm, heightMm);
  return image.width === expected.width && image.height === expected.height;
}

export function manualWorkshopPhotoKey(orderId: string, photoId: string) {
  return `private/personalizations/manual/${orderId}/${photoId}.png`;
}

export async function savedManualWorkshopPhotoKey(db: D1Database, photoId: string) {
  const match = await db
    .prepare(
      `SELECT t.order_id FROM order_tags t JOIN order_items i ON i.order_id=t.order_id
     WHERE t.tag='studio_manual' AND json_extract(i.personalization_json,'$.manual.photoId')=?1
     AND json_extract(i.personalization_json,'$.manual.photoStatus')='ready' LIMIT 1`,
    )
    .bind(photoId)
    .first<{ order_id: string }>();
  return match ? manualWorkshopPhotoKey(match.order_id, photoId) : null;
}
