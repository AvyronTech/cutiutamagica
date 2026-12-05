// Claim expired content in D1 before deleting bytes. A repeated cleanup safely retries R2.
export async function expireWorkshopImages(env: Env) {
  await env.DB.prepare(
    "DELETE FROM studio_drafts WHERE updated_at<datetime('now','-'||(SELECT draft_days FROM studio_settings WHERE id=1)||' days')",
  ).run();
  await env.DB.prepare(
    "DELETE FROM studio_configurations WHERE id IN (SELECT c.id FROM studio_configurations c WHERE NOT EXISTS(SELECT 1 FROM order_items oi WHERE oi.studio_configuration_id=c.id) AND c.created_at<datetime('now','-'||(SELECT draft_days FROM studio_settings WHERE id=1)||' days') LIMIT 40)",
  ).run();
  const eligible = `NOT EXISTS(SELECT 1 FROM studio_drafts d WHERE studio_images.id IN(json_extract(d.details,'$.inside'),json_extract(d.details,'$.outside'),json_extract(d.details,'$.original'))) AND NOT EXISTS(SELECT 1 FROM studio_configurations c JOIN order_items oi ON oi.studio_configuration_id=c.id JOIN orders o ON o.id=oi.order_id
 WHERE studio_images.id IN(c.inside_id,c.outside_id,c.original_id) AND NOT(
  (o.order_status IN('cancelled','completed') OR o.fulfillment_status IN ('delivered','returned')) AND julianday('now')-julianday(o.updated_at)>(SELECT photo_days FROM studio_settings WHERE id=1))) AND
 NOT EXISTS(SELECT 1 FROM studio_production_images pi JOIN product_serials ps ON ps.id=pi.serial_id JOIN order_items oi ON oi.id=ps.order_item_id JOIN orders o ON o.id=oi.order_id WHERE pi.image_id=studio_images.id AND NOT((o.order_status IN('cancelled','completed') OR o.fulfillment_status IN ('delivered','returned')) AND julianday('now')-julianday(o.updated_at)>(SELECT photo_days FROM studio_settings WHERE id=1))) AND
 julianday('now')-julianday(created_at)>(SELECT draft_days FROM studio_settings WHERE id=1)`;
  const rows = await env.DB.prepare(
    "UPDATE studio_images SET erased_at=CURRENT_TIMESTAMP WHERE id IN (SELECT id FROM studio_images WHERE erased_at IS NULL AND " +
      eligible +
      " LIMIT 20) RETURNING id",
  ).all();
  const retry = await env.DB.prepare(
    "SELECT id,storage_key FROM studio_images WHERE erased_at IS NOT NULL AND bytes>0 LIMIT 40",
  ).all<{ id: string; storage_key: string }>();
  for (const row of retry.results) {
    await env.MEDIA.delete(row.storage_key);
    await env.DB.prepare("UPDATE studio_images SET bytes=0 WHERE id=?1 AND erased_at IS NOT NULL")
      .bind(row.id)
      .run();
  }
  await env.DB.prepare(
    `UPDATE studio_document_exports SET erased_at=CURRENT_TIMESTAMP WHERE rowid IN (SELECT d.rowid FROM studio_document_exports d JOIN product_serials s ON s.id=d.serial_id JOIN order_items oi ON oi.id=s.order_item_id JOIN orders o ON o.id=oi.order_id WHERE d.erased_at IS NULL AND (o.order_status IN ('completed','cancelled') OR o.fulfillment_status IN ('returned','delivered')) AND julianday('now')-julianday(o.updated_at)>(SELECT photo_days FROM studio_settings WHERE id=1) LIMIT 20)`,
  ).run();
  const expired = await env.DB.prepare(
    "SELECT storage_key FROM studio_document_exports WHERE erased_at IS NOT NULL AND bytes>0 LIMIT 40",
  ).all<{ storage_key: string }>();
  for (const d of expired.results) {
    await env.MEDIA.delete(d.storage_key);
    await env.DB.prepare("UPDATE studio_document_exports SET bytes=0 WHERE storage_key=?1")
      .bind(d.storage_key)
      .run();
  }
  return rows.results.length;
}
