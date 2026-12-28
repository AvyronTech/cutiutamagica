import {
  workshopFallingMechanismSlug,
  workshopRoseMechanismSlug,
  workshopSunshineRefrainSlug,
} from "@/lib/melody-title";
import { readPublicReturnBenefit } from "../services/public-return-benefit";
import { mediaApprovalSql, localMediaPreview } from "../media-policy";
import { z } from "zod";
import { authenticateAdminRequest } from "@/lib/admin-auth";
import {
  profileShape,
  workshopMelodyTitle,
  type WorkshopBody,
  type WorkshopMechanism,
  type WorkshopExtra,
} from "@/lib/workshop";
import { PERSONALIZATION_BASE_PRICE_BANI } from "@/lib/personalization";
import { reviewJson, sameOrigin } from "../review-accounts";
import { boundedJson } from "./bounded-json";

const edit = z
  .object({
    slug: z.string().min(1).max(128),
    version: z.number().int().nonnegative(),
    measured: z.boolean(),
    profile: profileShape,
  })
  .strict();
export async function handleWorkshop(request: Request, env: Env) {
  const path = new URL(request.url).pathname;
  if (path === "/api/v1/workshop/return-benefit" && request.method === "GET") {
    return reviewJson({ data: await readPublicReturnBenefit(env.DB) });
  }
  const adminRoute = path === "/api/v1/admin/workshop";
  if (!adminRoute && path !== "/api/v1/workshop") return null;
  try {
    const admin = adminRoute
      ? await authenticateAdminRequest(
          request,
          env,
          request.method === "GET" ? "catalog.read" : "catalog.write",
        )
      : null;
    if (request.method === "PUT" && admin) {
      sameOrigin(request);
      const parsed = edit.safeParse(await boundedJson(request, 6000));
      if (!parsed.success) return reviewJson({ error: "Profil dimensional invalid." }, 422);
      const d = parsed.data;
      if (d.measured && (!d.profile.labelWidth || !d.profile.labelHeight))
        return reviewJson({ error: "Măsoară și suprafața etichetei." }, 422);
      const row = await env.DB.prepare(
        `INSERT INTO studio_profile_versions(product_id,version,profile_json,measured,author)
        SELECT p.id,?2+1,?3,?4,?5 FROM products p WHERE p.slug=?1 AND ?2=COALESCE((SELECT MAX(version) FROM studio_profile_versions WHERE product_id=p.id),0)
        RETURNING version`,
      )
        .bind(d.slug, d.version, JSON.stringify(d.profile), Number(d.measured), admin.id)
        .first();
      return row
        ? reviewJson({ data: row })
        : reviewJson({ error: "Profil modificat între timp sau produs necunoscut." }, 409);
    }
    if (request.method !== "GET") return reviewJson({ error: "Metodă nepermisă." }, 405);
    const [bodies, mechanisms, extras, designs, editions] = await env.DB.batch([
      env.DB.prepare(
        `SELECT p.slug,p.name,EXISTS(SELECT 1 FROM product_variants v JOIN inventory_levels il ON il.variant_id=v.id JOIN stock_locations l ON l.id=il.location_id AND l.active=1 WHERE v.product_id=p.id AND v.inventory_policy='deny' AND v.status='active' AND il.on_hand_quantity>il.reserved_quantity+il.safety_stock_quantity) available,s.version,s.profile_json,s.measured FROM studio_profile_versions s JOIN products p ON p.id=s.product_id WHERE p.status='active' AND s.version=(SELECT MAX(version) FROM studio_profile_versions WHERE product_id=p.id) ORDER BY (p.slug='kitten') DESC,p.name`,
      ),
      env.DB.prepare(
        `SELECT b.slug body,p.slug,COALESCE(NULLIF(a.display_name,''),m.title) title,c.verified,
          EXISTS(SELECT 1 FROM inventory_levels il JOIN stock_locations sl ON sl.id=il.location_id AND sl.active=1
           WHERE il.variant_id=v.id AND v.inventory_policy='deny' AND il.on_hand_quantity>il.reserved_quantity+il.safety_stock_quantity) available,
          CASE WHEN pm.id IS NOT NULL THEN '/media/'||pm.id END auditionUrl
         FROM studio_compatibility c
         JOIN products b ON b.id=c.body_product_id
         JOIN product_variants v ON v.id=c.mechanism_variant_id
         JOIN products p ON p.id=v.product_id
         JOIN melodies m ON m.id=v.melody_id
         LEFT JOIN product_audio_config a ON a.product_id=CASE WHEN p.slug=?2 THEN 'product_kitten' ELSE p.id END
          AND (p.slug!=?2 OR a.melody_id=v.melody_id)
         LEFT JOIN product_media pm ON p.slug IN (?1,?2) AND pm.id=a.media_id AND pm.product_id=a.product_id
          AND a.public_enabled=1 AND a.status='active' AND pm.media_type='audio' AND pm.status='active'
          AND pm.public_access=1 AND pm.r2_key IS NOT NULL AND ${mediaApprovalSql("pm", localMediaPreview(env))}
         WHERE p.status='active' AND v.status='active' AND p.slug NOT LIKE 'hp-%' AND p.slug!='got-winter'
          AND v.melody_id NOT IN (SELECT sv.melody_id FROM product_variants sv JOIN products sp ON sp.id=sv.product_id
           WHERE (sp.slug LIKE 'hp-%' OR sp.slug='got-winter') AND sv.melody_id IS NOT NULL)
         ORDER BY (p.slug='halloween'),p.name`,
      ).bind(workshopSunshineRefrainSlug, workshopFallingMechanismSlug),
      env.DB.prepare(
        `SELECT s.id,s.name,s.short_description description,b.unit_amount_bani price,s.status,json_extract(s.metadata_json,'$.bodies') bodies FROM service_offerings s JOIN billing_prices b ON b.id=s.id||'-ron' AND b.service_offering_id=s.id WHERE s.id IN ('studio-fragrance','studio-exterior','studio-wrap','studio-restore') AND ${adminRoute ? "s.status NOT IN ('retired','paused')" : "s.status='active' AND b.status='active' AND (s.id!='studio-fragrance' OR json_extract(s.metadata_json,'$.safetyVerified')=1)"} ORDER BY s.rowid`,
      ),
      env.DB.prepare(
        `SELECT d.id,d.name,d.tier,c.title collection,d.body_slugs,a.url FROM studio_designs d JOIN studio_design_asset_paths a ON a.id=d.id JOIN studio_design_collections c ON c.slug=d.collection_slug LEFT JOIN product_media pm ON pm.id=d.media_id WHERE d.state='active' AND (d.built_in IS NOT NULL OR (pm.media_type='image' AND pm.public_access=1 AND pm.status='active' AND pm.rights_status='cleared' AND ${mediaApprovalSql("pm", localMediaPreview(env))})) ORDER BY a.priority,c.title,d.name`,
      ),
      env.DB.prepare(
        `SELECT e.id,e.name,e.design_id,p.slug body,e.maximum FROM studio_editions e JOIN products p ON p.id=e.body_id WHERE e.active=1 AND date('now') BETWEEN e.starts AND e.ends AND e.maximum>(SELECT count(*) FROM studio_edition_units WHERE edition_id=e.id)`,
      ),
    ]);
    return reviewJson({
      data: {
        ...(adminRoute
          ? {
              unprofiled: (
                await env.DB.prepare(
                  "SELECT slug,name FROM products WHERE status!='archived' AND slug NOT IN (?1,?2,?3) AND NOT EXISTS(SELECT 1 FROM studio_profile_versions s WHERE s.product_id=products.id) ORDER BY name",
                )
                  .bind(
                    workshopRoseMechanismSlug,
                    workshopSunshineRefrainSlug,
                    workshopFallingMechanismSlug,
                  )
                  .all()
              ).results,
            }
          : {}),
        designs: designs.results,
        editions: editions.results,
        base: PERSONALIZATION_BASE_PRICE_BANI,
        bodies: bodies.results.map((raw) => {
          const { profile_json, ...row } = raw as Record<string, unknown>;
          const profile = JSON.parse(String(profile_json));
          if (!adminRoute) {
            delete profile.adhesive;
            delete profile.assembly;
          }
          return { ...row, profile } as WorkshopBody;
        }),
        mechanisms: (mechanisms.results as unknown as WorkshopMechanism[]).map((m) => ({
          ...m,
          title: workshopMelodyTitle(m.slug, m.title),
        })),
        extras: extras.results as unknown as WorkshopExtra[],
      },
    });
  } catch (error) {
    const status =
      error && typeof error === "object" && "statusCode" in error ? Number(error.statusCode) : 500;
    return reviewJson(
      { error: status === 403 ? "Acces nepermis." : "Atelierul nu a putut procesa cererea." },
      status,
    );
  }
}
