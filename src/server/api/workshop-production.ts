import { readWorkshopStockOverview } from "../db/workshop-stock.repository";
import { savedManualWorkshopPhotoKey } from "../services/workshop-framing";
import { withCartFragrance, workshopCartSelectionsSql } from "../services/cart-fragrance";
import type { WorkshopUnit } from "@/lib/workshop-dossier";
import { sanitizeWorkshopPng, workshopThumbnail } from "../services/workshop-png";
import { boundedBytes } from "./bounded-json";
import { z } from "zod";
import { authenticateAdminRequest } from "@/lib/admin-auth";
import { reviewJson, reviewFailure } from "../review-accounts";
import { boundedJson } from "./bounded-json";
import {
  getWorkshopOrderDetails,
  listWorkshopOrders,
  listWorkshopProjects,
  workshopProjectImage,
} from "../db/workshop-admin.repository";
const stage = z.enum([
  "validation",
  "graphics",
  "print",
  "assembly",
  "checked",
  "packed",
  "shipped",
  "returned",
  "blocked",
]);
const change = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("collection"),
    slug: z.string().regex(/^[a-z0-9-]{1,40}$/),
    title: z.string().trim().min(2).max(80),
  }),
  z.object({ action: z.literal("retryPrint"), serial: z.string().regex(/^[a-f0-9]{32}$/) }),
  z.object({
    action: z.literal("approveReturns"),
    version: z.enum(["atelier-14-v1", "atelier-3-v2"]),
    confirmed: z.literal(true),
  }),
  z.object({
    action: z.literal("material"),
    id: z.string().min(1).max(100),
    code: z.string().min(1).max(80),
    name: z.string().min(2).max(120),
    unit: z.string().min(1).max(40),
    onHand: z.number().int().min(0).max(10000000),
    version: z.number().int().nonnegative(),
    reason: z.string().min(3).max(400),
  }),
  z.object({
    action: z.literal("recipe"),
    material: z.string().min(1).max(100),
    subject: z
      .string()
      .regex(
        /^(body:[a-z0-9-]+|studio-(wrap|fragrance|exterior|restore)|extra:extra-(body|mechanism):[a-z0-9-]+)$/,
      ),
    units: z.number().int().min(0).max(10000),
  }),
  z.object({
    action: z.literal("printProfile"),
    material: z.enum(["photo", "label", "paper", "card"]),
    version: z.number().int().positive(),
    margin: z.number().min(3).max(40),
    x: z.number().min(0.95).max(1.05),
    y: z.number().min(0.95).max(1.05),
    quality: z.string().min(2).max(120),
    orientation: z.enum(["portrait", "landscape"]),
    verified: z.boolean(),
  }),
  z.object({
    action: z.literal("design"),
    id: z.string().min(1).max(100),
    name: z.string().min(2).max(120),
    collection: z.string().max(40),
    media: z.string().max(100).nullable(),
    tier: z.enum(["standard", "premium", "limited"]),
    rights: z.string().min(4).max(500),
    state: z.enum(["draft", "active", "archived"]),
    bodies: z.array(z.string().max(100)).min(1).max(100),
  }),
  z.object({
    action: z.literal("edition"),
    id: z.string().min(1).max(100),
    name: z.string().min(2).max(120),
    story: z.string().min(5).max(900),
    body: z.string().max(120),
    design: z.string().max(100),
    maximum: z.number().int().min(1).max(100000),
    starts: z.iso.date(),
    ends: z.iso.date(),
    active: z.boolean(),
  }),
  z.object({
    action: z.literal("stage"),
    serial: z.string().length(32),
    stage,
    note: z.string().max(800),
    previous: z.number().int().nonnegative(),
  }),
  z.object({
    action: z.literal("compatibility"),
    body: z.string().max(100),
    mechanism: z.string().max(100),
    verified: z.boolean(),
  }),
  z.object({
    action: z.literal("service"),
    id: z.enum([
      "studio-wrap",
      "studio-fragrance",
      "studio-exterior",
      "studio-restore",
      "extra-priority",
      "extra-body",
      "extra-mechanism",
    ]),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().min(2).max(500),
    price: z.number().int().min(0).max(100000),
    active: z.boolean(),
    instruction: z.string().max(1000),
    safetyVerified: z.boolean(),
    bodies: z.array(z.string().max(120)).max(100).default([]),
  }),
  z.object({
    action: z.literal("retention"),
    draft: z.number().int().min(1).max(90),
    photo: z.number().int().min(7).max(365),
  }),
  z.object({
    action: z.literal("guide"),
    body: z.string().max(100),
    version: z.number().int().nonnegative(),
    content: z.object({
      title: z.string().trim().min(1).max(120),
      story: z.string().trim().min(1).max(1200),
      use: z.string().trim().min(1).max(600),
      care: z.string().trim().min(1).max(600),
      safety: z.string().trim().max(600),
    }),
  }),
]);
export async function handleWorkshopProduction(request: Request, env: Env) {
  const u = new URL(request.url),
    path = u.pathname;
  if (!path.startsWith("/api/v1/admin/workshop/") && !path.startsWith("/api/v1/magic-id/"))
    return null;
  try {
    if (path.startsWith("/api/v1/magic-id/")) {
      const token = path.slice("/api/v1/magic-id/".length);
      if (request.method !== "GET" || !/^[a-f0-9]{32}$/.test(token))
        return reviewJson({ error: "Exemplar necunoscut." }, 404);
      const item = await env.DB.prepare(
        "SELECT s.serial_code,s.public_snapshot,e.number,e.total,e.name,e.story FROM product_serials s LEFT JOIN studio_edition_units e ON e.order_item_id=s.order_item_id AND e.unit=s.studio_unit WHERE s.public_token=?1",
      )
        .bind(token)
        .first<{
          serial_code: string;
          public_snapshot: string;
          number: number | null;
          total: number;
          name: string;
          story: string;
        }>();
      if (!item) return reviewJson({ error: "Exemplar necunoscut." }, 404);
      const { model, melody, finish, slug, story } = JSON.parse(item.public_snapshot);
      return reviewJson(
        {
          data: {
            serial: item.serial_code,
            edition: item.number
              ? { name: item.name, total: item.total, number: item.number, story: item.story }
              : null,
            model,
            melody,
            finish,
            slug,
            story,
          },
        },
        200,
        { "x-robots-tag": "noindex, nofollow", "referrer-policy": "no-referrer" },
      );
    }
    const ops = path === "/api/v1/admin/workshop/production",
      settings = path === "/api/v1/admin/workshop/settings",
      orders = path === "/api/v1/admin/workshop/orders",
      preview = path === "/api/v1/admin/workshop/projects/thumbnail",
      projects = path === "/api/v1/admin/workshop/projects",
      order = path.match(/^\/api\/v1\/admin\/workshop\/orders\/([\w-]{1,100})$/),
      file = path.match(/^\/api\/v1\/admin\/workshop\/images\/([a-f0-9-]{36})$/);
    const processed = path.match(
      /^\/api\/v1\/admin\/workshop\/production\/([a-f0-9]{32})\/(inside|outside)$/,
    );
    const archive = path.match(
      /^\/api\/v1\/admin\/workshop\/documents\/([a-f0-9]{32})\/(\d{1,8})\/(photo|label|paper|card)$/,
    );
    if (
      !ops &&
      !settings &&
      !orders &&
      !projects &&
      !preview &&
      !order &&
      !file &&
      !processed &&
      !archive
    )
      return reviewJson({ error: "Rută necunoscută." }, 404);
    if ((orders || projects || preview || order) && request.method !== "GET")
      return reviewJson({ error: "Metodă nepermisă." }, 405);
    const permission = settings
      ? request.method === "GET"
        ? "catalog.read"
        : "catalog.write"
      : request.method === "GET"
        ? "orders.read"
        : "orders.write";
    const admin = await authenticateAdminRequest(request, env, permission);
    if (preview) {
      const params = u.searchParams;
      const image = await workshopProjectImage(
        env.DB,
        params.get("kind") ?? "",
        params.get("id") ?? "",
        Number(params.get("revision")),
      );
      const object = image && (await env.MEDIA.get(image.storage_key));
      if (!image || !object || object.size !== image.bytes)
        return reviewJson({ error: "Miniatură indisponibilă." }, 404);
      const thumb = await workshopThumbnail(new Uint8Array(await object.arrayBuffer()));
      return new Response(thumb, {
        headers: {
          "content-type": "image/png",
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer",
          "x-robots-tag": "noindex, nofollow",
          "cross-origin-resource-policy": "same-origin",
        },
      });
    }
    if (projects) return reviewJson({ data: await listWorkshopProjects(env.DB) });
    if (order) {
      const detail = await getWorkshopOrderDetails(env.DB, order[1]);
      return detail.lines.length
        ? reviewJson({ data: detail })
        : reviewJson({ error: "Comandă personalizată indisponibilă." }, 404);
    }
    if (orders) {
      const search = (u.searchParams.get("q") || "").trim().slice(0, 128);
      const placedAt = u.searchParams.get("beforeAt");
      const id = u.searchParams.get("beforeId");
      const cursor =
        placedAt && placedAt.length <= 60 && id && /^[\w-]{1,100}$/.test(id)
          ? { placedAt, id }
          : undefined;
      const queue = z
        .enum(["all", "new", "processing", "payment"])
        .catch("all")
        .parse(u.searchParams.get("queue"));
      return reviewJson({ data: await listWorkshopOrders(env.DB, search, cursor, queue) });
    }
    if (archive) {
      const [, serial, revision, material] = archive,
        key =
          "private/personalizations/workshop/print/" +
          serial +
          "/" +
          revision +
          "/" +
          material +
          ".pdf";
      if (request.method === "PUT") {
        if (request.headers.get("content-type") !== "application/pdf")
          throw reviewFailure("PDF necesar.", 415);
        const bytes = await boundedBytes(request, 12 * 1024 * 1024);
        const signature = new TextDecoder().decode(bytes.subarray(0, 5));
        if (
          signature !== "%PDF-" ||
          !new TextDecoder().decode(bytes.subarray(-32)).includes("%%EOF")
        )
          throw reviewFailure("Document PDF invalid.", 422);
        const valid = await env.DB.prepare(
          `SELECT 1 FROM product_serials s JOIN order_items oi ON oi.id=s.order_item_id JOIN orders o ON o.id=oi.order_id WHERE s.id=?1 AND ?2=(SELECT count(*) FROM studio_production_images WHERE serial_id=s.id)
          AND NOT((o.order_status IN('cancelled','completed') OR o.fulfillment_status IN ('delivered','returned')) AND julianday('now')-julianday(o.updated_at)>(SELECT photo_days FROM studio_settings WHERE id=1))`,
        )
          .bind(serial, Number(revision))
          .first();
        if (!valid)
          throw reviewFailure(
            "Versiunea materialelor s-a schimbat sau perioada de păstrare a expirat.",
            409,
          );
        await env.DB.prepare(
          "INSERT INTO studio_document_exports(serial_id,revision,material,storage_key) VALUES(?1,?2,?3,?4) ON CONFLICT(serial_id,revision,material) DO NOTHING",
        )
          .bind(serial, Number(revision), material, key)
          .run();
        const active = await env.DB.prepare(
          "SELECT bytes FROM studio_document_exports WHERE storage_key=?1 AND erased_at IS NULL",
        )
          .bind(key)
          .first<{ bytes: number }>();
        if (!active) throw reviewFailure("Document expirat.", 410);
        if (!active.bytes) {
          await env.MEDIA.put(key, bytes, {
            onlyIf: { etagDoesNotMatch: "*" },
            httpMetadata: { contentType: "application/pdf", cacheControl: "private, no-store" },
          });
          const obj = await env.MEDIA.head(key);
          if (!obj) throw Error();
          await env.DB.prepare(
            "UPDATE studio_document_exports SET bytes=?2 WHERE storage_key=?1 AND erased_at IS NULL",
          )
            .bind(key, obj.size)
            .run();
        }
      } else if (request.method !== "GET") throw reviewFailure("Metodă nepermisă.", 405);
      const existing = await env.DB.prepare(
        "SELECT 1 FROM studio_document_exports WHERE storage_key=?1 AND erased_at IS NULL AND bytes>0",
      )
        .bind(key)
        .first();
      const obj = existing && (await env.MEDIA.get(key));
      if (!obj) throw reviewFailure("Document indisponibil.", 404);
      return new Response(obj.body, {
        headers: {
          "content-type": "application/pdf",
          "content-disposition": "attachment; filename=" + material + ".pdf",
          "content-security-policy": "sandbox",
          "x-content-type-options": "nosniff",
          "cache-control": "private,no-store",
        },
      });
    }
    if (processed && request.method === "POST") {
      const unit = await env.DB.prepare(
        "SELECT c.account_id,c.snapshot_json FROM product_serials s JOIN order_items oi ON oi.id=s.order_item_id JOIN studio_configurations c ON c.id=oi.studio_configuration_id WHERE s.id=?1",
      )
        .bind(processed[1])
        .first<{ account_id: string; snapshot_json: string }>();
      if (!unit) throw reviewFailure("Exemplar necunoscut.", 404);
      if (request.headers.get("content-type") !== "image/png")
        throw reviewFailure("PNG necesar.", 415);
      const data = await sanitizeWorkshopPng(await boundedBytes(request, 8 * 1024 * 1024)),
        snap = JSON.parse(unit.snapshot_json),
        outer = processed[2] === "outside";
      if (outer && !snap.extras.some((e: { id: string }) => e.id === "studio-exterior"))
        throw reviewFailure("Suprafață indisponibilă.", 422);
      const w = outer ? snap.profile.outerWidth : snap.profile.innerWidth,
        h = outer ? snap.profile.outerDepth : snap.profile.innerDepth;
      if (
        Math.abs(data.width / data.height / (w / h) - 1) > 0.012 ||
        Math.min(data.width / w, data.height / h) * 25.4 < 80
      )
        throw reviewFailure("Proporție sau rezoluție incompatibilă.", 422);
      const id = crypto.randomUUID(),
        key = "private/personalizations/workshop/" + id + ".png";
      await env.DB.prepare(
        "INSERT INTO studio_images(id,account_id,storage_key,width,height,bytes) VALUES(?1,?2,?3,?4,?5,?6)",
      )
        .bind(id, unit.account_id, key, data.width, data.height, data.blob.size)
        .run();
      await env.MEDIA.put(key, data.blob, {
        httpMetadata: { contentType: "image/png", cacheControl: "private, no-store" },
      });
      await env.DB.batch([
        env.DB.prepare("UPDATE studio_images SET state='ready' WHERE id=?1").bind(id),
        env.DB.prepare(
          "INSERT INTO studio_production_images(serial_id,side,version,image_id,admin_id) SELECT ?1,?2,COALESCE(max(version),0)+1,?3,?4 FROM studio_production_images WHERE serial_id=?1 AND side=?2",
        ).bind(processed[1], processed[2], id, admin.id),
      ]);
      await env.COMMERCE_EVENTS.send({
        version: 7,
        type: "workshop.print",
        serial: processed[1],
      }).catch(() => {});
      return reviewJson({ data: { id } }, 201);
    }
    if (request.method === "GET" && file) {
      const image = await env.DB.prepare(
        "SELECT storage_key FROM studio_images i WHERE id=?1 AND erased_at IS NULL AND (EXISTS(SELECT 1 FROM studio_configurations c JOIN order_items oi ON oi.studio_configuration_id=c.id WHERE i.id IN(c.inside_id,c.outside_id,c.original_id)) OR EXISTS(SELECT 1 FROM studio_production_images pi WHERE pi.image_id=i.id))",
      )
        .bind(file[1])
        .first<{ storage_key: string }>();
      const key = image?.storage_key ?? (await savedManualWorkshopPhotoKey(env.DB, file[1]));
      const obj = key && (await env.MEDIA.get(key));
      if (!obj) return reviewJson({ error: "Imagine indisponibilă." }, 404);
      return new Response(obj.body, {
        headers: {
          "content-type": "image/png",
          "cache-control": "private,no-store",
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer",
        },
      });
    }
    if (request.method === "GET" && ops) {
      const search = (u.searchParams.get("q") || "").trim().slice(0, 128);
      const orderId = u.searchParams.get("orderId");
      const items = await env.DB.prepare(
        `SELECT s.id,s.serial_code,s.public_token,s.studio_unit unit,s.created_at issued,(SELECT count(*) FROM studio_production_images WHERE serial_id=s.id) docRevision,o.order_number,EXISTS(SELECT 1 FROM order_items px WHERE px.order_id=o.id AND px.service_offering_id='extra-priority') priority,${workshopCartSelectionsSql} cartSelections,coalesce(oi.workshop_standard_json,oi.personalization_json) snapshot,(SELECT detail FROM studio_print_tasks WHERE serial_id=s.id) printNote,(SELECT state FROM studio_print_tasks WHERE serial_id=s.id) printState,
   (SELECT json_group_array(json_object('revision',revision,'material',material)) FROM studio_document_exports WHERE serial_id=s.id AND erased_at IS NULL) archive,
   coalesce((SELECT image_id FROM studio_production_images WHERE serial_id=s.id AND side='inside' ORDER BY version DESC LIMIT 1),
          CASE WHEN json_extract(oi.personalization_json,'$.manual.photoStatus')='ready' THEN json_extract(oi.personalization_json,'$.manual.photoId') END) processedInside,
   (SELECT image_id FROM studio_production_images WHERE serial_id=s.id AND side='outside' ORDER BY version DESC LIMIT 1) processedOutside,
   (SELECT json_object('name',name,'number',number,'total',total,'story',story) FROM studio_edition_units WHERE order_item_id=oi.id AND unit=s.studio_unit) certificate,
   coalesce((SELECT stage FROM studio_operations WHERE serial_id=s.id ORDER BY id DESC LIMIT 1),'validation') stage,
   coalesce((SELECT max(id) FROM studio_operations WHERE serial_id=s.id),0) previous
   FROM product_serials s JOIN order_items oi ON oi.id=s.order_item_id JOIN orders o ON o.id=oi.order_id
   WHERE s.public_token IS NOT NULL AND (?2 IS NULL OR o.id=?2)
     AND (?1='' OR s.serial_code=?1 OR o.order_number=?1 OR s.public_token=?1)
   ORDER BY CASE WHEN o.order_status NOT IN('cancelled','completed') AND o.fulfillment_status NOT IN('shipped','delivered','returned') THEN priority ELSE 0 END DESC,s.created_at DESC,s.rowid DESC LIMIT 100`,
      )
        .bind(search, orderId)
        .all<WorkshopUnit & { cartSelections: string }>();
      return reviewJson({ data: items.results.map(withCartFragrance) });
    }
    if (request.method === "GET" && settings) {
      const [services, policy, guides, designs, editions, materials, recipes, printProfiles] =
        await env.DB.batch([
          env.DB.prepare(
            `SELECT s.id,s.name,s.short_description description,b.unit_amount_bani price,s.status,s.metadata_json FROM service_offerings s JOIN billing_prices b ON b.id=s.id||'-ron' WHERE s.id IN('studio-restore','studio-fragrance','studio-exterior','studio-wrap','extra-priority','extra-body','extra-mechanism')`,
          ),
          env.DB.prepare("SELECT * FROM studio_settings"),
          env.DB.prepare(
            "SELECT p.slug,d.version,d.content_json FROM studio_document_versions d JOIN products p ON p.id=d.product_id WHERE d.version=(SELECT max(version) FROM studio_document_versions WHERE product_id=d.product_id)",
          ),
          env.DB.prepare("SELECT * FROM studio_designs ORDER BY name"),
          env.DB.prepare(
            "SELECT e.*,p.slug body,(SELECT count(*) FROM studio_edition_units WHERE edition_id=e.id) assigned FROM studio_editions e JOIN products p ON p.id=e.body_id ORDER BY e.name",
          ),
          env.DB.prepare("SELECT * FROM studio_materials ORDER BY name"),
          env.DB.prepare("SELECT * FROM studio_recipes ORDER BY subject"),
          env.DB.prepare(
            "SELECT a.* FROM studio_print_profiles a WHERE version=(SELECT max(version) FROM studio_print_profiles WHERE material=a.material) ORDER BY material",
          ),
        ]);
      const stockOverview = admin.permissions?.includes("inventory.read")
        ? await readWorkshopStockOverview(env.DB)
        : null;
      return reviewJson({
        data: {
          stockOverview,
          materials: materials.results,
          recipes: recipes.results,
          printProfiles: printProfiles.results,
          returnPolicy: await env.DB.prepare(
            "SELECT version,status,json_extract(content_json,'$.workshopBenefit') text FROM policy_versions WHERE id IN ('workshop-return-benefit-v1','workshop-return-benefit-v2') ORDER BY (id='workshop-return-benefit-v2') DESC LIMIT 1",
          ).first(),
          collections: (
            await env.DB.prepare(
              "SELECT slug,title FROM studio_design_collections ORDER BY title",
            ).all()
          ).results,
          designs: designs.results,
          editions: editions.results,
          services: services.results,
          retention: policy.results[0],
          guides: guides.results,
        },
      });
    }
    if (request.method !== "PUT" || file) throw reviewFailure("Metodă nepermisă.", 405);
    const parsed = change.safeParse(await boundedJson(request, 12000));
    if (!parsed.success) throw reviewFailure("Date invalide.", 422);
    const d = parsed.data;
    if ((d.action === "stage" || d.action === "retryPrint") !== ops)
      throw reviewFailure("Acțiune nepermisă.", 403);
    if (
      (d.action === "material" || d.action === "recipe") &&
      !admin.permissions.includes("inventory.write")
    )
      throw reviewFailure("Lipsește permisiunea de stoc.", 403);
    const writes: D1PreparedStatement[] = [];
    if (d.action === "collection")
      writes.push(
        env.DB.prepare(
          "INSERT INTO studio_design_collections(slug,title) VALUES(?1,?2) ON CONFLICT(slug) DO UPDATE SET title=excluded.title",
        ).bind(d.slug, d.title),
      );
    if (d.action === "design") {
      const json = JSON.stringify(d.bodies);
      if (
        d.media &&
        !(await env.DB.prepare(
          "SELECT 1 FROM product_media WHERE id=?1 AND media_type='image' AND rights_status='cleared' AND status='active' AND public_access=1",
        )
          .bind(d.media)
          .first())
      )
        throw reviewFailure("Media trebuie autorizată pentru utilizare.", 422);
      const existing = await env.DB.prepare("SELECT built_in FROM studio_designs WHERE id=?1")
        .bind(d.id)
        .first<{ built_in: string | null }>();
      const template = d.media ? null : (existing?.built_in ?? null);
      if (!d.media && !template) throw reviewFailure("Selectează un material autorizat.", 422);
      writes.push(
        env.DB.prepare(
          `INSERT INTO studio_designs(id,collection_slug,name,media_id,built_in,tier,rights_note,state,body_slugs) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9) ON CONFLICT(id) DO UPDATE SET collection_slug=excluded.collection_slug,name=excluded.name,media_id=excluded.media_id,built_in=excluded.built_in,tier=excluded.tier,rights_note=excluded.rights_note,state=excluded.state,body_slugs=excluded.body_slugs`,
        ).bind(d.id, d.collection, d.name, d.media, template, d.tier, d.rights, d.state, json),
      );
    }
    if (d.action === "edition") {
      if (d.ends < d.starts) throw reviewFailure("Perioadă invalidă.", 422);
      writes.push(
        env.DB.prepare(
          `INSERT INTO studio_editions(id,name,story,body_id,design_id,maximum,starts,ends,active) SELECT ?1,?2,?3,p.id,d.id,?6,?7,?8,?9 FROM products p JOIN studio_designs d ON d.id=?5 AND d.tier='limited' AND p.slug IN(SELECT value FROM json_each(d.body_slugs)) WHERE p.slug=?4
        ON CONFLICT(id) DO UPDATE SET active=excluded.active,ends=excluded.ends,name=excluded.name,story=excluded.story,maximum=excluded.maximum,body_id=excluded.body_id,design_id=excluded.design_id WHERE NOT EXISTS(SELECT 1 FROM studio_edition_units WHERE edition_id=excluded.id) OR (excluded.maximum=studio_editions.maximum AND excluded.body_id=studio_editions.body_id AND excluded.design_id=studio_editions.design_id AND excluded.name=studio_editions.name AND excluded.story=studio_editions.story)`,
        ).bind(
          d.id,
          d.name,
          d.story,
          d.body,
          d.design,
          d.maximum,
          d.starts,
          d.ends,
          Number(d.active),
        ),
      );
    }
    if (d.action === "material")
      writes.push(
        env.DB.prepare(
          `INSERT INTO studio_materials(id,code,name,unit,on_hand) SELECT ?1,?2,?3,?4,?5 WHERE ?6=coalesce((SELECT version FROM studio_materials WHERE id=?1),0)
      ON CONFLICT(id) DO UPDATE SET code=excluded.code,name=excluded.name,unit=excluded.unit,on_hand=excluded.on_hand,version=studio_materials.version+1 WHERE studio_materials.reserved<=excluded.on_hand`,
        ).bind(d.id, d.code, d.name, d.unit, d.onHand, d.version),
      );
    if (d.action === "recipe")
      writes.push(
        d.units
          ? env.DB.prepare(
              "INSERT INTO studio_recipes VALUES(?1,?2,?3) ON CONFLICT(material_id,subject) DO UPDATE SET units=excluded.units",
            ).bind(d.material, d.subject, d.units)
          : env.DB.prepare("DELETE FROM studio_recipes WHERE material_id=?1 AND subject=?2").bind(
              d.material,
              d.subject,
            ),
      );
    if (d.action === "printProfile")
      writes.push(
        env.DB.prepare(
          "INSERT INTO studio_print_profiles SELECT ?1,?2+1,?3,?4,?5,?6,?7,?8,?9 WHERE ?2=(SELECT max(version) FROM studio_print_profiles WHERE material=?1)",
        ).bind(
          d.material,
          d.version,
          d.margin,
          d.x,
          d.y,
          d.orientation,
          d.quality,
          Number(d.verified),
          admin.id,
        ),
      );
    if (d.action === "approveReturns") {
      if (!admin.roles.includes("owner"))
        throw reviewFailure("Doar proprietarul magazinului poate aproba politica.", 403);
      writes.push(
        env.DB.prepare(
          "UPDATE policy_versions SET status='retired' WHERE policy_type='returns' AND locale='ro-RO' AND status='active' AND version=(SELECT json_extract(content_json,'$.sourceVersion') FROM policy_versions WHERE policy_type='returns' AND locale='ro-RO' AND version=?1 AND status='draft')",
        ).bind(d.version),
        env.DB.prepare(
          "UPDATE policy_versions SET status='active',reviewed_by=?1,reviewed_at=CURRENT_TIMESTAMP,effective_at=CURRENT_TIMESTAMP WHERE policy_type='returns' AND locale='ro-RO' AND version=?2 AND status='draft' AND changes()>0",
        ).bind(admin.id, d.version),
      );
    }
    if (d.action === "retryPrint")
      writes.push(
        env.DB.prepare(
          "UPDATE studio_print_tasks SET state='pending',next_at=0,attempt=0,claim=NULL,detail=NULL WHERE serial_id=?1 AND state='blocked'",
        ).bind(d.serial),
      );
    if (d.action === "stage")
      writes.push(
        env.DB.prepare(
          "INSERT INTO studio_operations(serial_id,stage,author,note) SELECT id,?2,?3,?4 FROM product_serials WHERE id=?1 AND public_token IS NOT NULL AND COALESCE((SELECT max(id) FROM studio_operations WHERE serial_id=?1),0)=?5",
        ).bind(d.serial, d.stage, admin.id, d.note, d.previous),
      );
    if (d.action === "compatibility")
      writes.push(
        env.DB.prepare(
          `UPDATE studio_compatibility SET verified=?3 WHERE body_product_id=(SELECT id FROM products WHERE slug=?1) AND mechanism_variant_id IN (SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.slug=?2 AND p.slug NOT LIKE 'hp-%' AND p.slug!='got-winter')`,
        ).bind(d.body, d.mechanism, Number(d.verified)),
      );
    if (d.action === "service") {
      if (d.active && d.id === "studio-fragrance" && !d.safetyVerified)
        throw reviewFailure("Verifică fișa de siguranță a materialului parfumat.", 422);
      writes.push(
        env.DB.prepare(
          "UPDATE service_offerings SET name=?2,short_description=?3,status=?4,metadata_json=json_patch(metadata_json,?5) WHERE id=?1",
        ).bind(
          d.id,
          d.name,
          d.description,
          d.active ? "active" : "draft",
          JSON.stringify({
            instruction: d.instruction,
            safetyVerified: d.safetyVerified,
            bodies: d.bodies,
          }),
        ),
        env.DB.prepare(
          "UPDATE billing_prices SET unit_amount_bani=?2,status=?3 WHERE id=?1||'-ron'",
        ).bind(d.id, d.price, d.active ? "active" : "draft"),
      );
    }
    if (d.action === "retention")
      writes.push(
        env.DB.prepare("UPDATE studio_settings SET draft_days=?1,photo_days=?2 WHERE id=1").bind(
          d.draft,
          d.photo,
        ),
      );
    if (d.action === "guide")
      writes.push(
        env.DB.prepare(
          "INSERT INTO studio_document_versions(product_id,version,content_json,author) SELECT id,?2+1,?3,?4 FROM products WHERE slug=?1 AND coalesce((SELECT max(version) FROM studio_document_versions WHERE product_id=products.id),0)=?2",
        ).bind(d.body, d.version, JSON.stringify(d.content), admin.id),
      );
    writes.push(
      env.DB.prepare(
        "INSERT INTO studio_admin_changes(admin_id,subject,detail_json) SELECT ?1,?2,?3 WHERE changes()>0",
      ).bind(admin.id, d.action, JSON.stringify(d)),
    );
    const result = await env.DB.batch(writes);
    if (!result[0].meta.changes)
      throw reviewFailure("Înregistrarea s-a schimbat sau este indisponibilă.", 409);
    if (d.action === "stage" && ["graphics", "print", "assembly"].includes(d.stage)) {
      // The write and its outbox event have committed. Hourly dispatch recovers a failed queue call.
      const { enqueueWorkshopEmail } = await import("../queue/order-email");
      await enqueueWorkshopEmail(env, d.serial);
    }
    return reviewJson({ data: { saved: true } });
  } catch (e) {
    const status = e && typeof e === "object" && "statusCode" in e ? Number(e.statusCode) : 500;
    return reviewJson(
      {
        error:
          status < 500 && e instanceof Error ? e.message : "Operațiunea nu a putut fi efectuată.",
      },
      status,
    );
  }
}
