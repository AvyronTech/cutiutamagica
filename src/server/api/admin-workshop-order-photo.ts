import { authenticateAdminRequest } from "@/lib/admin-auth";
import { reviewFailure, reviewJson, reviewRate } from "../review-accounts";
import { boundedBytes } from "./bounded-json";
import { sanitizeWorkshopPng } from "../services/workshop-png";
import {
  manualWorkshopPhotoKey,
  matchesWorkshopFraming,
  workshopFramingSchema,
} from "../services/workshop-framing";

type ManualWorkshopOrder = {
  line_id: string;
  order_status: string;
  finish: string;
  melody: string;
  width: number;
  height: number;
  photo_id: string | null;
  photo_status: string;
};

export async function handleAdminWorkshopOrderPhoto(request: Request, env: Env) {
  const match = new URL(request.url).pathname.match(
    /^\/api\/v1\/admin\/workshop\/orders\/([a-f0-9-]{36})\/photo(\/image)?$/i,
  );
  if (!match) return null;
  const [, orderId, imagePath] = match;
  const read = request.method === "GET";
  if (!read && (request.method !== "POST" || imagePath))
    return reviewJson({ error: "Metodă nepermisă." }, 405);
  try {
    const admin = await authenticateAdminRequest(
      request,
      env,
      read ? "orders.read" : "orders.write",
    );
    const line = await env.DB.prepare(
      `SELECT i.id line_id,o.order_status,i.variant_name finish,i.melody_name melody,
       json_extract(i.workshop_standard_json,'$.profile.innerWidth') width,
       json_extract(i.workshop_standard_json,'$.profile.innerDepth') height,
       json_extract(i.personalization_json,'$.manual.photoId') photo_id,
       json_extract(i.personalization_json,'$.manual.photoStatus') photo_status
       FROM orders o JOIN order_items i ON i.order_id=o.id
       WHERE o.id=?1 AND i.studio_configuration_id IS NULL
       AND json_extract(i.personalization_json,'$.source')='admin_manual'
       ORDER BY i.created_at,i.id LIMIT 1`,
    )
      .bind(orderId)
      .first<ManualWorkshopOrder>();
    if (!line || !(line.width > 0) || !(line.height > 0))
      throw reviewFailure("Personalizare manuală indisponibilă.", 404);
    if (read && imagePath) {
      const file =
        line.photo_id && line.photo_status === "ready"
          ? await env.MEDIA.get(manualWorkshopPhotoKey(orderId, line.photo_id))
          : null;
      if (!file) throw reviewFailure("Fotografie indisponibilă.", 404);
      return new Response(file.body, {
        headers: {
          "content-type": "image/png",
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer",
        },
      });
    }
    if (read)
      return reviewJson({
        data: {
          finish: line.finish,
          melody: line.melody,
          width: line.width,
          height: line.height,
          photoStatus: line.photo_status,
          editable: line.order_status === "draft" && !line.photo_id,
        },
      });
    if (line.order_status !== "draft" || line.photo_id || line.photo_status !== "awaiting_upload")
      throw reviewFailure(
        "Imaginea poate fi atașată o singură dată, cât comanda este în ciornă.",
        409,
      );
    if (request.headers.get("content-type") !== "image/png")
      throw reviewFailure("Este necesar un fișier PNG.", 415);

    let rawCrop: unknown;
    try {
      rawCrop = JSON.parse((request.headers.get("x-workshop-framing") ?? "").slice(0, 400));
    } catch {
      throw reviewFailure("Încadrarea lipsește.", 422);
    }
    const crop = workshopFramingSchema.safeParse(rawCrop);
    if (!crop.success) throw reviewFailure("Încadrarea nu este validă.", 422);
    await reviewRate(env, ["manual-workshop-photo:" + admin.id], 20);
    const image = await sanitizeWorkshopPng(await boundedBytes(request, 8 * 1024 * 1024));
    if (!matchesWorkshopFraming(image, line.width, line.height, crop.data))
      throw reviewFailure("Încadrarea sau rezoluția nu corespunde capacului.", 422);
    const id = crypto.randomUUID();
    const key = manualWorkshopPhotoKey(orderId, id);
    await env.MEDIA.put(key, image.blob, {
      httpMetadata: { contentType: "image/png", cacheControl: "private, no-store" },
    });

    const [updated] = await env.DB.batch([
      env.DB.prepare(
        `UPDATE order_items SET personalization_json=json_set(personalization_json,
         '$.manual.photoId',?2,'$.manual.photoStatus','ready','$.manual.crop',json(?3),
         '$.manual.width',?4,'$.manual.height',?5,'$.manual.bytes',?6,'$.manual.photoAttachedAt',CURRENT_TIMESTAMP)
         WHERE id=?1 AND json_extract(personalization_json,'$.manual.photoStatus')='awaiting_upload'
         AND EXISTS(SELECT 1 FROM orders WHERE id=order_items.order_id AND order_status='draft')`,
      ).bind(
        line.line_id,
        id,
        JSON.stringify(crop.data),
        image.width,
        image.height,
        image.blob.size,
      ),
      env.DB.prepare(
        `INSERT INTO order_events(id,order_id,event_type,actor_type,actor_id,message,metadata_json)
         SELECT ?1,order_id,'order.studio.photo_attached','admin',?2,'Fotografia încadrată a fost atașată.',
          json_object('width',?4,'height',?5)
         FROM order_items WHERE id=?3 AND json_extract(personalization_json,'$.manual.photoId')=?6`,
      ).bind(crypto.randomUUID(), admin.id, line.line_id, image.width, image.height, id),
    ]);
    if (updated.meta.changes !== 1) {
      await env.MEDIA.delete(key);
      throw reviewFailure(
        "Fotografia a fost atașată din altă sesiune sau comanda a fost modificată.",
        409,
      );
    }
    return reviewJson({ data: { id } }, 201);
  } catch (error) {
    const status =
      error && typeof error === "object" && "statusCode" in error ? Number(error.statusCode) : 500;
    return reviewJson(
      {
        error:
          status < 500 && error instanceof Error
            ? error.message
            : "Fotografia nu a putut fi salvată.",
      },
      status,
    );
  }
}
