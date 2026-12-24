import { workshopSunshineRefrainSlug } from "@/lib/melody-title";
import { approvedWorkshopSummary } from "@/lib/workshop-approved";
import { workshopMelodyTitle } from "@/lib/workshop";
import { mediaApprovalSql, localMediaPreview } from "../media-policy";
import { z } from "zod";
import {
  reviewJson,
  reviewFailure,
  currentReviewer,
  sameOrigin,
  reviewRate,
  requestIP,
} from "../review-accounts";
import { boundedBytes, boundedJson } from "./bounded-json";
import { sanitizeWorkshopPng } from "../services/workshop-png";
import { matchesWorkshopFraming, workshopFramingSchema } from "../services/workshop-framing";
import { PERSONALIZATION_BASE_PRICE_BANI } from "@/lib/personalization";
import { profileShape, type WorkshopExtra } from "@/lib/workshop";
const photo = z.string().uuid().nullable();
const schema = z
  .object({
    body: z.string().min(1).max(100),
    version: z.number().int().positive(),
    melody: z.string().max(100),
    inside: photo,
    outside: photo,
    original: photo,
    insideCrop: workshopFramingSchema.nullable().optional(),
    outsideCrop: workshopFramingSchema.nullable().optional(),
    insideBrief: z.string().trim().max(1000),
    outsideBrief: z.string().trim().max(1000),
    extras: z
      .array(z.enum(["studio-fragrance", "studio-restore", "studio-exterior", "studio-wrap"]))
      .max(4),
    insideDesign: z.string().max(120).nullable().optional(),
    outsideDesign: z.string().max(120).nullable().optional(),
    edition: z.string().max(120).nullable().optional(),
    confirmed: z.literal(true),
    draftRevision: z.number().int().positive().optional(),
    recoveryConfigurationId: z.string().uuid().optional(),
  })
  .strict();
export async function handleWorkshopFiles(request: Request, env: Env) {
  const path = new URL(request.url).pathname;
  const availability = path.match(
    /^\/api\/v1\/workshop\/configurations\/([a-f0-9-]{36})\/availability$/,
  );
  const summary = path.match(/^\/api\/v1\/workshop\/configurations\/([a-f0-9-]{36})\/summary$/);
  const recovery = path.match(/^\/api\/v1\/workshop\/configurations\/([a-f0-9-]{36})\/recovery$/);
  const draft = path === "/api/v1/workshop/draft",
    ownedImage = path.match(/^\/api\/v1\/workshop\/images\/([a-f0-9-]{36})$/);
  if (
    !availability &&
    !recovery &&
    !summary &&
    !draft &&
    !ownedImage &&
    !["/api/v1/workshop/images", "/api/v1/workshop/configurations"].includes(path)
  )
    return null;
  try {
    const user = await currentReviewer(request, env);
    if (!user)
      throw reviewFailure("Autentifică-te în contul tău pentru a salva configurația.", 401);
    if (summary) {
      if (request.method !== "GET") throw reviewFailure("Metodă nepermisă.", 405);
      const config = await env.DB.prepare(
        "SELECT snapshot_json,total_bani,inside_id,outside_id FROM studio_configurations WHERE id=?1 AND account_id=?2",
      )
        .bind(summary[1], user.id)
        .first<{
          snapshot_json: string;
          total_bani: number;
          inside_id: string | null;
          outside_id: string | null;
        }>();
      if (!config) throw reviewFailure("Personalizarea nu este disponibilă în acest cont.", 404);
      const snapshot = JSON.parse(config.snapshot_json);
      if (
        (snapshot.inside ?? null) !== config.inside_id ||
        (snapshot.outside ?? null) !== config.outside_id
      )
        throw reviewFailure("Fișa aprobată necesită verificare.", 409);
      const ids = [config.inside_id, config.outside_id].filter(Boolean);
      const images = await env.DB.prepare(
        "SELECT id,storage_key,bytes FROM studio_images WHERE account_id=?1 AND state='ready' AND erased_at IS NULL AND id IN(SELECT value FROM json_each(?2))",
      )
        .bind(user.id, JSON.stringify(ids))
        .all<{ id: string; storage_key: string; bytes: number }>();
      if (
        images.results.length !== new Set(ids).size ||
        (
          await Promise.all(
            images.results.map(
              async (i) => (await env.MEDIA.head(i.storage_key))?.size === i.bytes,
            ),
          )
        ).includes(false)
      )
        throw reviewFailure(
          "Fotografia aprobată nu mai este disponibilă. Verifică personalizarea.",
          409,
        );
      return reviewJson({
        data: approvedWorkshopSummary(summary[1], snapshot, config.total_bani),
      });
    }
    if (recovery) {
      if (request.method !== "GET") throw reviewFailure("Metodă nepermisă.", 405);
      const config = await env.DB.prepare(
        `SELECT snapshot_json,inside_id,outside_id,original_id FROM studio_configurations WHERE id=?1 AND account_id=?2`,
      )
        .bind(recovery[1], user.id)
        .first<{
          snapshot_json: string;
          inside_id: string | null;
          outside_id: string | null;
          original_id: string | null;
        }>();
      if (!config) throw reviewFailure("Personalizarea nu este disponibilă în acest cont.", 404);
      const snapshot = JSON.parse(config.snapshot_json);
      const issues: string[] = [];
      const ids = [config.inside_id, config.outside_id, config.original_id].filter(Boolean);
      const owned = await env.DB.prepare(
        `SELECT id,storage_key,bytes FROM studio_images WHERE account_id=?1 AND erased_at IS NULL AND state='ready' AND id IN(SELECT value FROM json_each(?2))`,
      )
        .bind(user.id, JSON.stringify(ids))
        .all<{ id: string; storage_key: string; bytes: number }>();
      const available = new Set(
        (
          await Promise.all(
            owned.results.map(async (image) =>
              (await env.MEDIA.head(image.storage_key))?.size === image.bytes ? image.id : null,
            ),
          )
        ).filter(Boolean),
      );
      const photo = (id: string | null, label: string) => {
        if (id && !available.has(id)) {
          issues.push(`Fotografie indisponibilă: ${label}`);
          return null;
        }
        return id;
      };
      const inside = photo(config.inside_id, "interior"),
        outside = photo(config.outside_id, "exterior"),
        original = photo(config.original_id, "original");
      const supported = new Set([
        "studio-fragrance",
        "studio-restore",
        "studio-exterior",
        "studio-wrap",
      ]);
      const extras = (snapshot.extras ?? []).flatMap((extra: { id: string }) => {
        if (supported.has(extra.id)) return [extra.id];
        issues.push(`Opțiune indisponibilă: ${extra.id}`);
        return [];
      });
      const validated = schema
        .omit({ confirmed: true, draftRevision: true, recoveryConfigurationId: true })
        .safeParse({
          body: snapshot.body,
          version: snapshot.version,
          melody:
            snapshot.mechanism === "kitten" &&
            ["You Are My Sunshine", "You Are My Sunshine - Refren"].includes(snapshot.melody)
              ? workshopSunshineRefrainSlug
              : (snapshot.mechanism ?? ""),
          inside,
          outside,
          original,
          insideCrop: inside ? (snapshot.insideCrop ?? null) : null,
          outsideCrop: outside ? (snapshot.outsideCrop ?? null) : null,
          insideBrief: snapshot.insideBrief ?? "",
          outsideBrief: snapshot.outsideBrief ?? "",
          insideDesign: snapshot.insideDesign ?? null,
          outsideDesign: snapshot.outsideDesign ?? null,
          edition: snapshot.edition ?? null,
          extras,
        });
      if (!validated.success)
        throw reviewFailure("Personalizarea istorică nu poate fi redeschisă automat.", 409);
      const draftRow = await env.DB.prepare(
        "SELECT revision FROM studio_drafts WHERE account_id=?1 AND julianday(updated_at)>=julianday('now','-'||(SELECT draft_days FROM studio_settings WHERE id=1)||' days')",
      )
        .bind(user.id)
        .first<{ revision: number }>();
      return reviewJson({
        data: { draft: { ...validated.data, revision: draftRow?.revision ?? 0 }, issues },
      });
    }
    if (availability) {
      if (request.method !== "GET") throw reviewFailure("Metodă nepermisă.", 405);
      const item = await env.DB.prepare(
        `SELECT 1 FROM studio_configurations c JOIN products p ON p.id=c.body_id AND p.status='active' AND p.storefront_state='available' JOIN studio_compatibility cp ON cp.body_product_id=c.body_id AND cp.mechanism_variant_id=c.mechanism_id AND cp.verified=1 JOIN product_variants v ON v.product_id=p.id AND v.status='active' AND v.inventory_policy='deny'
       WHERE c.account_id=?1 AND c.id=?2 AND c.profile_version=(SELECT max(version) FROM studio_profile_versions WHERE product_id=c.body_id)
       AND NOT EXISTS(SELECT 1 FROM product_variants donor WHERE donor.id=c.mechanism_id AND donor.id='variant_kitten_standard'
         AND donor.melody_id='melody_cant_help_falling_in_love' AND json_extract(c.snapshot_json,'$.melody') IS NOT 'Can’t Help Falling in Love')
       AND NOT EXISTS(SELECT 1 FROM studio_images i WHERE i.id IN(c.inside_id,c.outside_id,c.original_id) AND i.erased_at IS NOT NULL)
       AND NOT EXISTS(SELECT 1 FROM json_each(c.snapshot_json,'$.extras') j LEFT JOIN billing_prices bp ON bp.id=json_extract(j.value,'$.id')||'-ron' LEFT JOIN service_offerings s ON s.id=bp.service_offering_id WHERE s.status IS NOT 'active' OR bp.status IS NOT 'active' OR bp.unit_amount_bani IS NOT json_extract(j.value,'$.price'))
       AND EXISTS(SELECT 1 FROM inventory_levels il JOIN stock_locations l ON l.id=il.location_id AND l.active=1 WHERE il.variant_id=v.id AND il.on_hand_quantity>il.reserved_quantity+il.safety_stock_quantity)
       AND EXISTS(SELECT 1 FROM inventory_levels il JOIN stock_locations l ON l.id=il.location_id AND l.active=1 WHERE il.variant_id=c.mechanism_id AND il.on_hand_quantity>il.reserved_quantity+il.safety_stock_quantity)`,
      )
        .bind(user.id, availability[1])
        .first();
      return item ? reviewJson({ data: true }) : reviewJson({ error: "Indisponibil." }, 409);
    }
    if (ownedImage && request.method === "GET") {
      const row = await env.DB.prepare(
        "SELECT storage_key FROM studio_images WHERE id=?1 AND account_id=?2 AND state='ready' AND erased_at IS NULL",
      )
        .bind(ownedImage[1], user.id)
        .first<{ storage_key: string }>();
      const obj = row && (await env.MEDIA.get(row.storage_key));
      if (!obj) throw reviewFailure("Imagine indisponibilă.", 404);
      return new Response(obj.body, {
        headers: {
          "content-type": "image/png",
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff",
        },
      });
    }
    if (ownedImage) throw reviewFailure("Metodă nepermisă.", 405);
    if (draft && request.method === "GET") {
      const row = await env.DB.prepare(
        "SELECT details,revision,cart_pending FROM studio_drafts WHERE account_id=?1 AND julianday(updated_at)>=julianday('now','-'||(SELECT draft_days FROM studio_settings WHERE id=1)||' days')",
      )
        .bind(user.id)
        .first<{
          details: string;
          revision: number;
          cart_pending: number;
        }>();
      return reviewJson({
        data: row
          ? {
              ...JSON.parse(row.details),
              revision: row.revision,
              cartPending: row.cart_pending === 1,
            }
          : null,
      });
    }
    if (request.method === "GET" && path.endsWith("configurations")) {
      const rows = await env.DB.prepare(
        "SELECT c.id,p.slug,c.snapshot_json,c.total_bani,c.created_at FROM studio_configurations c JOIN products p ON p.id=c.body_id WHERE c.account_id=?1 ORDER BY c.created_at DESC LIMIT 50",
      )
        .bind(user.id)
        .all();
      return reviewJson({
        data: rows.results.map((raw) => {
          const r = raw as Record<string, unknown>,
            s = JSON.parse(String(r.snapshot_json));
          return {
            id: r.id,
            slug: r.slug,
            melody: s.melody,
            finish: s.finish,
            total: r.total_bani,
            created: r.created_at,
          };
        }),
      });
    }
    if (draft && request.method === "PATCH") {
      sameOrigin(request);
      await reviewRate(env, ["studio:" + user.id, "studio-ip:" + requestIP(request)], 60);
      const change = z.object({ revision: z.number().int().positive() }).strict();
      const parsed = change.safeParse(await boundedJson(request, 300));
      if (!parsed.success) throw reviewFailure("Personalizare invalidă.", 422);
      const result = await env.DB.prepare(
        "UPDATE studio_drafts SET cart_pending=0 WHERE account_id=?1 AND revision=?2",
      )
        .bind(user.id, parsed.data.revision)
        .run();
      if (!result.meta.changes) throw reviewFailure("Personalizarea s-a schimbat.", 409);
      return reviewJson({ data: true });
    }
    if (request.method !== "POST") throw reviewFailure("Metodă nepermisă.", 405);
    sameOrigin(request);
    await reviewRate(env, ["studio:" + user.id, "studio-ip:" + requestIP(request)], 60);
    if (path.endsWith("images")) {
      if (request.headers.get("content-type") !== "image/png")
        throw reviewFailure("PNG necesar.", 415);
      await reviewRate(env, ["studio-upload:" + user.id], 16);
      await reviewRate(env, ["studio-upload-ip:" + requestIP(request)], 28);
      const bytes = await boundedBytes(request, 8 * 1024 * 1024),
        image = await sanitizeWorkshopPng(bytes),
        id = crypto.randomUUID(),
        key = "private/personalizations/workshop/" + id + ".png";
      const reserved = await env.DB.prepare(
        `INSERT INTO studio_images(id,account_id,storage_key,width,height,bytes) SELECT ?1,?2,?3,?4,?5,?6 WHERE (SELECT COALESCE(SUM(bytes),0) FROM studio_images WHERE account_id=?2 AND created_at>=datetime('now','-1 day'))+?6<=48000000`,
      )
        .bind(id, user.id, key, image.width, image.height, image.blob.size)
        .run();
      if (!reserved.meta.changes)
        throw reviewFailure("Limita zilnică pentru fotografii a fost atinsă.", 429);
      await env.MEDIA.put(key, image.blob, {
        httpMetadata: { contentType: "image/png", cacheControl: "private, no-store" },
      });
      await env.DB.prepare("UPDATE studio_images SET state='ready' WHERE id=?1").bind(id).run();
      return reviewJson({ data: { id } }, 201);
    }
    if (draft) {
      const shape = schema
        .omit({ confirmed: true, draftRevision: true, recoveryConfigurationId: true })
        .extend({
          revision: z.number().int().nonnegative(),
          cartPending: z.literal(true).optional(),
          newCartProject: z.literal(true).optional(),
        });
      const parsed = shape.safeParse(await boundedJson(request, 8000));
      if (!parsed.success) throw reviewFailure("Personalizare invalidă.", 422);
      const { revision, cartPending, newCartProject, ...values } = parsed.data;
      const ids = [...new Set([values.inside, values.outside, values.original].filter(Boolean))];
      const row = await env.DB.prepare(
        `INSERT INTO studio_drafts(account_id,revision,details,cart_pending)
          SELECT ?1,COALESCE((SELECT revision FROM studio_drafts WHERE account_id=?1),0)+1,?3,?6
          WHERE (SELECT count(*) FROM studio_images WHERE id IN (SELECT value FROM json_each(?4))
            AND state='ready' AND erased_at IS NULL AND account_id=?1)=?5
          AND ?2=COALESCE((SELECT revision FROM studio_drafts WHERE account_id=?1
            AND julianday(updated_at)>=julianday('now','-'||(SELECT draft_days FROM studio_settings WHERE id=1)||' days')),0)
          ON CONFLICT(account_id) DO UPDATE SET
            revision=excluded.revision,details=excluded.details,updated_at=CURRENT_TIMESTAMP,
            cart_pending=CASE WHEN ?2=0 THEN excluded.cart_pending ELSE MAX(studio_drafts.cart_pending,excluded.cart_pending) END,
            cart_configuration_id=CASE WHEN ?2=0 OR ?7=1 THEN NULL ELSE studio_drafts.cart_configuration_id END
          RETURNING revision`,
      )
        .bind(
          user.id,
          revision,
          JSON.stringify(values),
          JSON.stringify(ids),
          ids.length,
          cartPending ? 1 : 0,
          cartPending && newCartProject ? 1 : 0,
        )
        .first();
      if (!row)
        throw reviewFailure(
          "Personalizarea s-a schimbat sau fotografia a expirat. Reîncarcă atelierul.",
          409,
        );
      return reviewJson({ data: row });
    }
    const parsed = schema.safeParse(await boundedJson(request, 8000));
    if (!parsed.success) throw reviewFailure("Configurație invalidă.", 422);
    const { confirmed, draftRevision, recoveryConfigurationId, ...d } = parsed.data;
    if (recoveryConfigurationId && draftRevision)
      throw reviewFailure("Alege o singură personalizare pentru confirmare.", 422);
    if (
      recoveryConfigurationId &&
      !(await env.DB.prepare("SELECT 1 FROM studio_configurations WHERE id=?1 AND account_id=?2")
        .bind(recoveryConfigurationId, user.id)
        .first())
    )
      throw reviewFailure("Personalizarea nu este disponibilă în acest cont.", 404);
    const draftDetails = draftRevision ? JSON.stringify(d) : null;
    const saved = draftRevision
      ? await env.DB.prepare(
          `SELECT cart_configuration_id FROM studio_drafts
           WHERE account_id=?1 AND revision=?2 AND details=?3 AND cart_pending=1
           AND julianday(updated_at)>=julianday('now','-'||(SELECT draft_days FROM studio_settings WHERE id=1)||' days')`,
        )
          .bind(user.id, draftRevision, draftDetails)
          .first<{ cart_configuration_id: string | null }>()
      : null;
    if (draftRevision && !saved)
      throw reviewFailure("Personalizarea s-a schimbat. Verifică detaliile din coș.", 409);
    const extraIds = [...new Set(d.extras)];
    const row = await env.DB.prepare(
      `SELECT p.id,p.name,p.slug,sp.profile_json,sp.measured,v.id mechanism,COALESCE(NULLIF((SELECT display_name FROM product_audio_config WHERE product_id=v.product_id),''),m.title) melody FROM products p
 JOIN studio_profile_versions sp ON sp.product_id=p.id AND sp.version=?2 AND sp.version=(SELECT max(version) FROM studio_profile_versions WHERE product_id=p.id)
 JOIN studio_compatibility cp ON cp.body_product_id=p.id AND cp.verified=1 JOIN product_variants v ON v.id=cp.mechanism_variant_id AND v.status='active' AND v.inventory_policy='deny'
 JOIN products mp ON mp.id=v.product_id AND mp.slug=?3 AND mp.status='active' AND mp.slug NOT LIKE 'hp-%' AND mp.slug!='got-winter'
 JOIN melodies m ON m.id=v.melody_id WHERE p.slug=?1 AND p.status='active' AND p.storefront_state='available'
 AND v.melody_id NOT IN(SELECT sv.melody_id FROM product_variants sv JOIN products sp ON sp.id=sv.product_id WHERE (sp.slug LIKE 'hp-%' OR sp.slug='got-winter') AND sv.melody_id IS NOT NULL)
 AND EXISTS(SELECT 1 FROM inventory_levels il JOIN stock_locations l ON l.id=il.location_id AND l.active=1 WHERE il.variant_id=v.id AND il.on_hand_quantity>il.reserved_quantity+il.safety_stock_quantity)
 AND EXISTS(SELECT 1 FROM product_variants bv JOIN inventory_levels il ON il.variant_id=bv.id JOIN stock_locations l ON l.id=il.location_id AND l.active=1 WHERE bv.product_id=p.id AND bv.status='active' AND bv.inventory_policy='deny' AND il.on_hand_quantity>il.reserved_quantity+il.safety_stock_quantity)`,
    )
      .bind(d.body, d.version, d.melody)
      .first<{
        id: string;
        name: string;
        slug: string;
        profile_json: string;
        measured: number;
        mechanism: string;
        melody: string;
      }>();
    if (!row) throw reviewFailure("Combinația de corp și mecanism nu este disponibilă.", 409);
    const profile = profileShape.parse(JSON.parse(row.profile_json));
    const rows = await env.DB.prepare(
      `SELECT s.id,s.name,b.unit_amount_bani price,b.code,s.tax_rate_bps tax,json_extract(s.metadata_json,'$.instruction') instruction FROM service_offerings s JOIN billing_prices b ON b.id=s.id||'-ron' AND b.service_offering_id=s.id AND b.status='active' WHERE s.status='active' AND s.id IN(SELECT value FROM json_each(?1)) AND (coalesce(json_array_length(s.metadata_json,'$.bodies'),0)=0 OR ?2 IN(SELECT value FROM json_each(s.metadata_json,'$.bodies'))) AND (s.id!='studio-fragrance' OR json_extract(s.metadata_json,'$.safetyVerified')=1)`,
    )
      .bind(JSON.stringify(extraIds), d.body)
      .all<WorkshopExtra & { code: string }>();
    if (rows.results.length !== extraIds.length)
      throw reviewFailure("Un serviciu selectat nu este disponibil pentru producție.", 409);
    const second = extraIds.includes("studio-exterior"),
      restore = extraIds.includes("studio-restore");
    if (
      (!d.inside && !d.insideDesign && d.insideBrief.length < 12) ||
      (second && !d.outside && !d.outsideDesign && d.outsideBrief.length < 12) ||
      (!second && (d.outside || d.outsideBrief || d.outsideDesign)) ||
      (restore && (!d.original || !d.inside))
    )
      throw reviewFailure(
        "Completează imaginile sau specificațiile fiecărei suprafețe înainte de confirmare.",
        422,
      );
    const designIds = [d.insideDesign, d.outsideDesign].filter(Boolean);
    const designs = await env.DB.prepare(
      `SELECT d.id,d.name,a.url FROM studio_designs d JOIN studio_design_asset_paths a ON a.id=d.id LEFT JOIN product_media pm ON pm.id=d.media_id WHERE d.id IN(SELECT value FROM json_each(?1)) AND d.state='active' AND ?2 IN(SELECT value FROM json_each(d.body_slugs)) AND (d.built_in IS NOT NULL OR (pm.public_access=1 AND pm.status='active' AND pm.rights_status='cleared' AND ${mediaApprovalSql("pm", localMediaPreview(env))}))`,
    )
      .bind(JSON.stringify(designIds), d.body)
      .all<{ id: string; name: string; url: string }>();
    if (
      designs.results.length !== new Set(designIds).size ||
      (d.insideDesign && d.inside) ||
      (d.outsideDesign && d.outside)
    )
      throw reviewFailure("Design incompatibil.", 422);
    if (
      d.edition &&
      !(await env.DB.prepare(
        "SELECT 1 FROM studio_editions e JOIN studio_designs a ON a.id=e.design_id AND a.tier='limited' WHERE e.id=?1 AND e.body_id=?2 AND e.design_id=?3 AND e.active=1 AND date('now') BETWEEN e.starts AND e.ends",
      )
        .bind(d.edition, row.id, d.insideDesign ?? null)
        .first())
    )
      throw reviewFailure("Ediție indisponibilă.", 409);
    const ids = [d.inside, d.outside, d.original].filter((x) => x != null);
    const images = await env.DB.prepare(
      "SELECT id,width,height,storage_key,bytes FROM studio_images WHERE account_id=?1 AND state='ready' AND erased_at IS NULL AND id IN(SELECT value FROM json_each(?2))",
    )
      .bind(user.id, JSON.stringify(ids))
      .all<{ id: string; width: number; height: number; storage_key: string; bytes: number }>();
    if (images.results.length !== new Set(ids).size)
      throw reviewFailure("Fotografie indisponibilă.", 422);
    const stored = await Promise.all(
      images.results.map((image) => env.MEDIA.head(image.storage_key)),
    );
    if (stored.some((asset, index) => !asset || asset.size !== images.results[index].bytes))
      throw reviewFailure("Fotografia nu mai este disponibilă. Încarc-o din nou.", 422);
    for (const [id, w, h, framing] of [
      [d.inside, profile.innerWidth, profile.innerDepth, d.insideCrop],
      [d.outside, profile.outerWidth, profile.outerDepth, d.outsideCrop],
    ] as const) {
      if (!id) continue;
      const img = images.results.find((i) => i.id === id)!;
      if (!matchesWorkshopFraming(img, w, h, framing))
        throw reviewFailure("Încadrarea sau rezoluția fotografiei nu permite imprimarea.", 422);
    }
    const id = crypto.randomUUID(),
      total = PERSONALIZATION_BASE_PRICE_BANI + rows.results.reduce((n, e) => n + e.price, 0);
    const guideRow = await env.DB.prepare(
      "SELECT version,content_json FROM studio_document_versions WHERE product_id=?1 ORDER BY version DESC LIMIT 1",
    )
      .bind(row.id)
      .first<{ version: number; content_json: string }>();
    const guide = guideRow
      ? { version: guideRow.version, ...JSON.parse(guideRow.content_json) }
      : null;
    const printProfiles = await env.DB.prepare(
      "SELECT a.material,a.version,a.margin_mm,a.scale_x,a.scale_y,a.orientation,a.quality,a.verified FROM studio_print_profiles a WHERE version=(SELECT max(version) FROM studio_print_profiles WHERE material=a.material)",
    ).all();
    const returns = await env.DB.prepare(
      "SELECT version,json_extract(content_json,'$.workshopBenefit') benefit FROM policy_versions WHERE policy_type='returns' AND locale='ro-RO' AND status='active'",
    ).first();
    const snapshot = {
      sku: "CM-ATELIER-PERS",
      internalCode: "CM-CFG-" + id.toUpperCase(),
      returns,
      measured: row.measured,
      printProfiles: printProfiles.results,
      guide,
      designs: designs.results,
      insideDesign: d.insideDesign ?? null,
      outsideDesign: d.outsideDesign ?? null,
      edition: d.edition ?? null,
      schema: 1,
      body: d.body,
      product: row.name,
      finish: profile.finish,
      profile,
      version: d.version,
      draftRevision: draftRevision ?? null,
      approvalId: id,
      approvedAt: new Date().toISOString(),
      melody: workshopMelodyTitle(d.melody, row.melody),
      mechanism: d.melody,
      inside: d.inside,
      outside: d.outside,
      original: restore ? d.original : null,
      insideCrop: d.inside ? (d.insideCrop ?? null) : null,
      outsideCrop: d.outside ? (d.outsideCrop ?? null) : null,
      insideBrief: d.insideBrief,
      outsideBrief: d.outsideBrief,
      extras: rows.results.map((extra) => ({ ...extra, sku: extra.code, internalCode: extra.id })),
      base: PERSONALIZATION_BASE_PRICE_BANI,
      total,
      confirmed,
    };
    const create = env.DB.prepare(
      `INSERT INTO studio_configurations(id,account_id,body_id,profile_version,mechanism_id,inside_id,outside_id,original_id,snapshot_json,total_bani)
       SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10
       WHERE ?11 IS NULL OR EXISTS(
         SELECT 1 FROM studio_drafts WHERE account_id=?2 AND revision=?11 AND details=?12 AND cart_pending=1
       )`,
    ).bind(
      id,
      user.id,
      row.id,
      d.version,
      row.mechanism,
      d.inside,
      d.outside,
      snapshot.original,
      JSON.stringify(snapshot),
      total,
      draftRevision ?? null,
      draftDetails,
    );
    if (draftRevision) {
      const [created] = await env.DB.batch([
        create,
        env.DB.prepare(
          `UPDATE studio_drafts SET cart_pending=0,cart_configuration_id=?3
          WHERE account_id=?1 AND revision=?2 AND EXISTS(SELECT 1 FROM studio_configurations WHERE id=?3)`,
        ).bind(user.id, draftRevision, id),
      ]);
      if (!created.meta.changes)
        throw reviewFailure("Personalizarea s-a schimbat. Verifică detaliile din coș.", 409);
    } else {
      await create.run();
    }
    return reviewJson(
      {
        data: {
          id,
          slug: row.slug,
          total,
          replacedId: recoveryConfigurationId ?? saved?.cart_configuration_id ?? null,
        },
      },
      201,
    );
  } catch (e) {
    const status = e && typeof e === "object" && "statusCode" in e ? Number(e.statusCode) : 500;
    return reviewJson(
      {
        error: status < 500 && e instanceof Error ? e.message : "Salvarea nu a putut fi efectuată.",
      },
      status,
    );
  }
}
