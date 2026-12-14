import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { mediaApprovalSql } from "@/server/media-policy";
export const getProductVideoSchema = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().min(1).max(120) }))
  .handler(async ({ data }) => {
    const video = await env.DB.prepare(
      `SELECT pac.title,video.created_at AS upload_date,pac.duration_seconds,video.id AS video_id,poster.id AS poster_id
 FROM product_animation_config pac JOIN products p ON p.id=pac.product_id
 JOIN product_media video ON video.id=pac.video_media_id JOIN product_media poster ON poster.id=pac.poster_media_id
 WHERE p.slug=?1 AND p.status='active' AND p.published_at IS NOT NULL AND pac.enabled=1 AND pac.status='ready'
 AND video.status='active' AND video.public_access=1 AND video.mime_type LIKE 'video/%' AND ${mediaApprovalSql("video")}
 AND poster.status='active' AND poster.public_access=1 AND poster.mime_type LIKE 'image/%' AND ${mediaApprovalSql("poster")}`,
    )
      .bind(data.slug)
      .first<{
        title: string;
        upload_date: string;
        duration_seconds: number | null;
        video_id: string;
        poster_id: string;
      }>();
    if (!video || !Number.isFinite(Date.parse(video.upload_date))) return null;
    return {
      "@type": "VideoObject",
      name: video.title,
      uploadDate: new Date(video.upload_date).toISOString(),
      contentUrl: `https://cutiutamagica.eu/media/${video.video_id}`,
      thumbnailUrl: `https://cutiutamagica.eu/media/${video.poster_id}`,
      ...(video.duration_seconds && video.duration_seconds > 0
        ? { duration: `PT${video.duration_seconds}S` }
        : {}),
    };
  });
