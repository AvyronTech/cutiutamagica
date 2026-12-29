import { enqueueOrderEmails } from "@/server/queue/order-email";
import { authenticateAdminRequest } from "@/lib/admin-auth";
import {
  corporateQuote,
  corporateRequestSchema,
  CORPORATE_PRICE_BANI,
  type CorporateProject,
} from "@/features/corporate/model";
import { boundedFormData, boundedJson } from "./bounded-json";
import { requestIP, reviewFailure, reviewJson, reviewRate, sameOrigin } from "../review-accounts";
import { sanitizeWorkshopPng } from "../services/workshop-png";
import { z } from "zod";

const adminPath = "/api/v1/admin/corporate";
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("settings"), accepting: z.boolean() }),
  z.object({
    action: z.literal("status"),
    id: z.string().uuid(),
    status: z.enum(["review", "approved", "declined"]),
  }),
  z.object({
    action: z.literal("order"),
    id: z.string().uuid(),
    shippingBani: z.number().int().min(0).max(1_000_000),
    paymentMethod: z.enum(["bank_transfer", "cash_on_delivery"]),
    address: z.string().trim().min(5).max(240),
    billingAddress: z.string().trim().min(5).max(240),
    billingTown: z.string().trim().min(2).max(100),
    billingCounty: z.string().trim().min(2).max(100),
    taxId: z.string().trim().min(2).max(32),
  }),
]);
function normalizedPhone(phone: string) {
  const compact = phone.replace(/[\s().-]/g, "");
  const value = /^0\d{9}$/.test(compact)
    ? "+40" + compact.slice(1)
    : /^40\d{9}$/.test(compact)
      ? "+" + compact
      : compact;
  if (!/^\+[1-9]\d{7,14}$/.test(value)) throw reviewFailure("Număr de telefon invalid.", 422);
  return value;
}
export async function handleCorporate(request: Request, env: Env) {
  const url = new URL(request.url),
    admin = url.pathname.startsWith(adminPath);
  try {
    if (!admin) {
      if (request.method !== "POST") throw reviewFailure("Metodă nepermisă.", 405);
      sameOrigin(request);
      await reviewRate(env, ["corporate-ip:" + requestIP(request)], 8);
      const form = await boundedFormData(request, 8_500_000);
      const parsed = corporateRequestSchema.parse(JSON.parse(String(form.get("request"))));
      parsed.phone = normalizedPhone(parsed.phone);
      if (
        parsed.date &&
        (!Number.isFinite(Date.parse(parsed.date)) ||
          parsed.date < new Date().toISOString().slice(0, 10))
      )
        throw reviewFailure("Data solicitată este invalidă.", 422);
      const existing = await env.DB.prepare(
        "SELECT id,details_json,logo_key FROM corporate_requests WHERE id=?",
      )
        .bind(parsed.id)
        .first<{ id: string; details_json: string; logo_key: string | null }>();
      const details = JSON.stringify(parsed);
      const logo = form.get("logo");
      const hasLogo = logo instanceof File && logo.size > 0;
      if (existing) {
        if (existing.details_json !== details || Boolean(existing.logo_key) !== hasLogo)
          throw reviewFailure("Cererea a fost deja salvată.", 409);
        return reviewJson({ data: { id: parsed.id } });
      }
      await reviewRate(env, ["corporate-email:" + parsed.email.toLowerCase()], 4);
      const settings = await env.DB.prepare(
        "SELECT accepting_requests FROM corporate_settings WHERE id=1",
      ).first<number>("accepting_requests");
      if (!settings) throw reviewFailure("Momentan cererile nu sunt disponibile.", 503);
      let key: string | null = null;
      if (hasLogo) {
        if (!(logo instanceof File) || parsed.model !== "corporate" || logo.type !== "image/png")
          throw reviewFailure("Imagine PNG necesară.", 422);
        const bytes = await sanitizeWorkshopPng(new Uint8Array(await logo.arrayBuffer()));
        key = `private/corporate/${parsed.id}/${crypto.randomUUID()}.png`;
        await env.MEDIA.put(key, bytes.blob, { httpMetadata: { contentType: "image/png" } });
      }
      try {
        await env.DB.prepare(
          "INSERT INTO corporate_requests(id,details_json,logo_key) VALUES(?,?,?)",
        )
          .bind(parsed.id, details, key)
          .run();
      } catch (error) {
        if (key) await env.MEDIA.delete(key);
        const replay = await env.DB.prepare(
          "SELECT details_json FROM corporate_requests WHERE id=?",
        )
          .bind(parsed.id)
          .first<string>("details_json");
        if (replay !== details) throw error;
      }
      await enqueueOrderEmails(env, parsed.id);
      return reviewJson({ data: { id: parsed.id } }, 201);
    }
    const user = await authenticateAdminRequest(
      request,
      env,
      request.method === "GET" ? "orders.read" : "orders.write",
    );
    if (request.method === "GET") {
      const logoId = url.pathname.match(
        /^\/api\/v1\/admin\/corporate\/([a-f0-9-]{36})\/logo$/,
      )?.[1];
      if (logoId) {
        const key = await env.DB.prepare("SELECT logo_key FROM corporate_requests WHERE id=?")
          .bind(logoId)
          .first<string>("logo_key");
        const obj = key && (await env.MEDIA.get(key));
        if (!obj) throw reviewFailure("Imagine indisponibilă.", 404);
        return new Response(obj.body, {
          headers: {
            "content-type": "image/png",
            "cache-control": "private, no-store",
            "x-content-type-options": "nosniff",
          },
        });
      }
      const [projects, settings, counts] = await env.DB.batch([
        env.DB.prepare("SELECT * FROM corporate_requests ORDER BY created_at DESC LIMIT 100"),
        env.DB.prepare("SELECT * FROM corporate_settings WHERE id=1"),
        env.DB.prepare("SELECT status,count(*) AS count FROM corporate_requests GROUP BY status"),
      ]);
      return reviewJson({
        data: { projects: projects.results, settings: settings.results[0], counts: counts.results },
      });
    }
    if (request.method !== "POST") throw reviewFailure("Metodă nepermisă.", 405);
    const action = actionSchema.parse(await boundedJson(request, 4096));
    if (action.action === "settings") {
      await env.DB.prepare(
        "UPDATE corporate_settings SET accepting_requests=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=1",
      )
        .bind(Number(action.accepting), user.id)
        .run();
      return reviewJson({ data: true });
    }
    const project = await env.DB.prepare("SELECT * FROM corporate_requests WHERE id=?")
      .bind(action.id)
      .first<CorporateProject>();
    if (!project) throw reviewFailure("Cerere necunoscută.", 404);
    if (action.action === "status") {
      if (project.status === "ordered") throw reviewFailure("Comanda este deja înregistrată.", 409);
      const result = await env.DB.prepare(
        "UPDATE corporate_requests SET status=?,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status=?",
      )
        .bind(action.status, user.id, action.id, project.status)
        .run();
      if (!result.meta.changes) throw reviewFailure("Comanda este deja înregistrată.", 409);
      return reviewJson({ data: true });
    }
    if (project.order_id) return reviewJson({ data: { orderId: project.order_id } });
    if (project.status !== "approved")
      throw reviewFailure("Aprobă oferta înainte de conversie.", 409);
    const details = corporateRequestSchema.parse(JSON.parse(project.details_json));
    const quote = corporateQuote(details.quantity);
    const shipping = quote.freeShipping ? 0 : action.shippingBani;
    if (quote.freeShipping && action.shippingBani !== 0)
      throw reviewFailure("Transportul este gratuit.", 422);
    const orderId = project.id;
    const orderNumber = `CM-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${orderId.replaceAll("-", "").slice(0, 8).toUpperCase()}`;
    const donorSlug =
      details.model === "corporate"
        ? details.finish === "black"
          ? "sunshine"
          : "kitten"
        : details.model;
    const donor = await env.DB.prepare(
      `SELECT p.id AS product_id,p.tax_rate_bps,v.id AS variant_id,v.sku,
         COALESCE(NULLIF(a.display_name,''),m.title) AS melody_name
       FROM products p JOIN product_variants v ON v.product_id=p.id AND v.status='active' AND v.inventory_policy='deny'
       LEFT JOIN product_audio_config a ON a.product_id=p.id LEFT JOIN melodies m ON m.id=v.melody_id
       JOIN channel_listings cl ON cl.variant_id=v.id AND cl.product_id=p.id AND cl.channel_id='channel_website' AND cl.status='active' WHERE p.slug=? AND p.status='active' AND p.storefront_state='available' ORDER BY v.sort_order,v.created_at LIMIT 1`,
    )
      .bind(donorSlug)
      .first<{
        product_id: string;
        variant_id: string;
        sku: string;
        tax_rate_bps: number;
        melody_name: string | null;
      }>();
    if (!donor)
      throw reviewFailure(
        "Modelul de bază nu este disponibil în catalog. Verifică stocul și disponibilitatea.",
        409,
      );
    const mechanism =
      details.model === "corporate" && details.melody !== donorSlug
        ? await env.DB.prepare(
            `SELECT v.id,COALESCE(NULLIF(a.display_name,''),m.title) AS melody_name
             FROM product_variants v JOIN products p ON p.id=v.product_id
             JOIN studio_compatibility cp ON cp.mechanism_variant_id=v.id AND cp.body_product_id=? AND cp.verified=1
             LEFT JOIN product_audio_config a ON a.product_id=p.id LEFT JOIN melodies m ON m.id=v.melody_id
             WHERE p.slug=? AND p.status='active' AND v.status='active' AND v.inventory_policy='deny' ORDER BY v.sort_order,v.created_at LIMIT 1`,
          )
            .bind(donor.product_id, details.melody)
            .first<{ id: string; melody_name: string | null }>()
        : { id: donor.variant_id, melody_name: donor.melody_name };
    if (!mechanism)
      throw reviewFailure(
        "Mecanismul ales trebuie verificat și disponibil în atelier înainte de conversie.",
        409,
      );
    const sku = donor.sku;
    const productName =
      details.model === "corporate"
        ? "Cutiuța Corporate"
        : details.model === "sunshine"
          ? "You Are My Sunshine · Corporate"
          : "Winter Is Coming · Corporate";
    const now = new Date().toISOString();
    const taxRate = donor.tax_rate_bps;
    try {
      await env.DB.batch([
        env.DB.prepare(
          "INSERT INTO orders(id,order_number,public_token,idempotency_key,channel_id,order_status,payment_status,fulfillment_status,currency,subtotal_bani,discount_bani,shipping_bani,total_bani,customer_name,customer_email,customer_phone_e164,payment_method_requested,internal_note,placed_at,created_at,updated_at) VALUES(?,?,?,?,'channel_website','pending','unpaid','unfulfilled','RON',?,?,?,?,?,?,?,?,?,?,?,?)",
        ).bind(
          orderId,
          orderNumber,
          crypto.randomUUID(),
          `corporate:${orderId}`,
          quote.subtotal,
          quote.discount,
          shipping,
          quote.merchandise + shipping,
          details.contact,
          details.email,
          details.phone,
          action.paymentMethod,
          `Cadouri Corporate B2B · ${details.company} · ${project.id}`,
          now,
          now,
          now,
        ),
        env.DB.prepare(
          "INSERT INTO order_items(id,order_id,product_id,variant_id,sku,product_name,variant_name,melody_name,quantity,unit_price_bani,unit_discount_bani,tax_rate_bps,line_subtotal_bani,line_discount_bani,line_total_bani,personalization_json) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        ).bind(
          crypto.randomUUID(),
          orderId,
          donor.product_id,
          donor.variant_id,
          sku,
          productName,
          details.model === "corporate" ? details.finish : null,
          mechanism.melody_name,
          details.quantity,
          CORPORATE_PRICE_BANI,
          quote.discount / details.quantity,
          taxRate,
          quote.subtotal,
          quote.discount,
          quote.merchandise,
          JSON.stringify({
            corporate: {
              requestId: project.id,
              mechanismVariantId: mechanism.id,
              finish: details.finish,
              melody: details.melody,
              frame: details.frame,
              names: details.names,
            },
          }),
        ),
        ...(
          [
            ["shipping", action.address, details.town, details.county],
            ["billing", action.billingAddress, action.billingTown, action.billingCounty],
          ] as const
        ).map(([type, address, town, county]) =>
          env.DB.prepare(
            "INSERT INTO order_addresses(id,order_id,address_type,full_name,company_name,tax_id,phone_e164,line1,city,county,country_code) VALUES(?,?,?,?,?,?,?,?,?,?,'RO')",
          ).bind(
            crypto.randomUUID(),
            orderId,
            type,
            details.contact,
            details.company,
            action.taxId,
            details.phone,
            address,
            town,
            county,
          ),
        ),
        env.DB.prepare(
          "INSERT INTO order_events(id,order_id,event_type,to_status,actor_type,actor_id,message,metadata_json) VALUES(?,?,'order.created','pending/unfulfilled','admin',?,'Ofertă Corporate acceptată',?)",
        ).bind(
          crypto.randomUUID(),
          orderId,
          user.id,
          JSON.stringify({ corporateRequestId: project.id }),
        ),
        env.DB.prepare(
          "INSERT INTO order_tags(order_id,tag,created_by_admin_user_id) VALUES(?,'corporate_b2b',?)",
        ).bind(orderId, user.id),
        env.DB.prepare(
          "UPDATE corporate_requests SET order_id=?,shipping_bani=?,status='ordered',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='approved'",
        ).bind(orderId, shipping, project.id),
        env.DB.prepare(
          "INSERT INTO audit_log(id,actor_admin_user_id,actor_label,action,entity_type,entity_id,after_json,metadata_json) VALUES(?,?,?,'corporate.order.create','order',?,?,'{}')",
        ).bind(
          crypto.randomUUID(),
          user.id,
          user.id,
          orderId,
          JSON.stringify({ orderNumber, totalBani: quote.merchandise + shipping }),
        ),
      ]);
    } catch (error) {
      const current = await env.DB.prepare("SELECT order_id FROM corporate_requests WHERE id=?")
        .bind(project.id)
        .first<{ order_id: string | null }>();
      if (!current?.order_id) throw error;
    }
    await enqueueOrderEmails(env, orderId);
    return reviewJson({ data: { orderId } });
  } catch (error) {
    const status =
      (error as { statusCode?: number })?.statusCode ??
      (error instanceof z.ZodError || error instanceof SyntaxError ? 422 : 500);
    if ((error as Error)?.message?.includes("INSUFFICIENT_STOCK"))
      return reviewJson(
        {
          error:
            "Stocul modelului de bază este insuficient. Confirmă aprovizionarea înainte de conversie.",
        },
        409,
      );
    return reviewJson(
      {
        error:
          status < 500
            ? error instanceof z.ZodError || error instanceof SyntaxError
              ? "Verifică datele completate."
              : (error as Error).message
            : "Cererea nu a putut fi procesată.",
      },
      status,
    );
  }
}
