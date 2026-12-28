import { workshopRoseMechanismSlug } from "@/lib/melody-title";
import type { WorkshopStockOverview, WorkshopStockVariant } from "@/lib/workshop-stock";

export async function readWorkshopStockOverview(db: D1Database): Promise<WorkshopStockOverview> {
  const [variants, materials] = await db.batch([
    db.prepare(`
      WITH workshop_products AS (
        SELECT p.id,p.slug,p.name,
          CASE WHEN EXISTS(SELECT 1 FROM studio_profile_versions sp WHERE sp.product_id=p.id)
            OR EXISTS(SELECT 1 FROM channel_listings cl WHERE cl.product_id=p.id)
            THEN 'box' ELSE 'workshop-mechanism' END kind
        FROM products p
        WHERE p.status!='archived' AND p.product_type='music_box'
          AND p.slug NOT IN ('fairy','starwars-dad','hp-always')
          AND (EXISTS(SELECT 1 FROM channel_listings cl WHERE cl.product_id=p.id AND cl.channel_id='channel_website')
            OR EXISTS(SELECT 1 FROM studio_profile_versions sp WHERE sp.product_id=p.id)
            OR EXISTS(SELECT 1 FROM studio_compatibility cp JOIN product_variants donor ON donor.id=cp.mechanism_variant_id WHERE donor.product_id=p.id))
      ),
      balances AS (
        SELECT il.variant_id,COUNT(*) locations,SUM(il.on_hand_quantity) physical,
          SUM(il.reserved_quantity) reserved,SUM(il.safety_stock_quantity) safety,
          SUM(MAX(0,il.on_hand_quantity-il.reserved_quantity-il.safety_stock_quantity)) available
        FROM inventory_levels il JOIN stock_locations l ON l.id=il.location_id AND l.active=1
        GROUP BY il.variant_id
      )
      SELECT v.id,p.id productId,p.slug,p.name,v.sku,p.kind,v.status,v.inventory_policy inventoryPolicy,
        COALESCE(b.locations,0) locations,COALESCE(b.physical,0) physical,
        COALESCE(b.reserved,0) reserved,COALESCE(b.safety,0) safety,COALESCE(b.available,0) available,
        (SELECT COALESCE(SUM(r.quantity),0) FROM inventory_reservations r WHERE r.variant_id=v.id AND r.status='consumed') consumed,
        COALESCE(NULLIF(a.display_name,''),m.title) melody,
        CASE WHEN pm.id IS NULL THEN 'missing'
          WHEN a.status='active' AND a.public_enabled=1 AND pm.status='active' AND pm.public_access=1
            AND pm.rights_status='cleared' AND pm.marketing_approved=1 THEN 'approved'
          ELSE 'unavailable' END audio,
        pm.duration_seconds audioSeconds,
        (SELECT json_group_array(json_object('slug',body.slug,'name',body.name,'verified',cp.verified))
          FROM studio_compatibility cp JOIN products body ON body.id=cp.body_product_id AND body.status!='archived'
          WHERE cp.mechanism_variant_id=v.id) compatibility
      FROM workshop_products p JOIN product_variants v ON v.product_id=p.id AND v.status!='archived'
      LEFT JOIN balances b ON b.variant_id=v.id
      LEFT JOIN melodies m ON m.id=v.melody_id
      LEFT JOIN product_audio_config a ON a.product_id=CASE WHEN p.slug='atelier-falling-in-love' THEN 'product_kitten' ELSE p.id END
        AND (p.slug!='atelier-falling-in-love' OR a.melody_id=v.melody_id)
      LEFT JOIN product_media pm ON pm.id=a.media_id AND pm.product_id=a.product_id AND pm.media_type='audio'
      ORDER BY p.kind,p.name,v.sort_order,v.sku
    `),
    db.prepare(`
      SELECT material_id id,SUM(units) consumed
      FROM studio_material_reservations WHERE state='consumed' GROUP BY material_id
    `),
  ]);

  const variantRows = variants.results as unknown as (Omit<
    WorkshopStockVariant,
    "compatibility"
  > & {
    compatibility: string;
  })[];
  return {
    variants: variantRows.map((row) => ({
      ...row,
      ...(row.slug === workshopRoseMechanismSlug
        ? { audio: "approved" as const, audioSeconds: 15 }
        : {}),
      compatibility: (
        JSON.parse(row.compatibility) as Array<{
          slug: string;
          name: string;
          verified: number;
        }>
      ).map((body) => ({ ...body, verified: body.verified === 1 })),
    })),
    materialConsumption: materials.results as WorkshopStockOverview["materialConsumption"],
  };
}
