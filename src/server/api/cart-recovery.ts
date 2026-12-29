import {
  cartFilters,
  cartDetails,
  listCarts,
  inspectContact,
  recoveryConfiguration,
} from "../services/cart-insights";
import { checkoutSettingsSchema } from "@/lib/checkout-settings";
import { credential, readSetting } from "../services/growth-settings";
import { authenticateAdminRequest } from "@/lib/admin-auth";
import { boundedJson, boundedBytes } from "./bounded-json";
import {
  recoverySettingsSchema,
  RECOVERY_CONSENT_TEXT,
  RECOVERY_CONSENT_VERSION,
} from "@/lib/cart-recovery-contracts";
import {
  recoverySettings,
  recoverySelection,
  verifyRecoveryToken,
  renderRecoveryEmail,
  queueCartRecoveries,
  type RecoveryCart,
} from "../services/cart-recovery";
import { digestHex, type CommerceEnv } from "../integrations/provider-runtime";
import { handleCartSession } from "./cart-session";
import { listPublicCatalog } from "../db/catalog.repository";
import { z } from "zod";
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex, nofollow",
      "referrer-policy": "no-referrer",
    },
  });
export async function handleCartRecovery(
  request: Request,
  env: CommerceEnv,
): Promise<Response | null> {
  const url = new URL(request.url),
    path = url.pathname;
  if (!path.startsWith("/api/v1/cart/recovery/") && path !== "/api/v1/admin/cart-recovery")
    return null;
  try {
    if (path === "/api/v1/cart/recovery/config" && request.method === "GET") {
      const s = await recoverySettings(env.DB);
      return json({
        data: {
          enabled: s.enabled && s.legalAcknowledged,
          version: RECOVERY_CONSENT_VERSION,
          text: RECOVERY_CONSENT_TEXT,
        },
      });
    }
    if (path === "/api/v1/admin/cart-recovery") {
      const view = url.searchParams.get("view");
      const reveal = view === "contact" && request.method === "POST";
      const admin = await authenticateAdminRequest(
        request,
        env,
        request.method === "GET" || reveal ? "integrations.read" : "integrations.write",
      );
      if (request.method !== "GET" && request.headers.get("origin") !== url.origin)
        return json({ error: { message: "Origine nepermisă." } }, 403);
      if (reveal) {
        if (!admin.permissions.includes("customers.read"))
          return json({ error: { message: "Acces restricționat la datele clienților." } }, 403);
        const { id, revision } = z
          .object({ id: z.string().uuid(), revision: z.number().int().nonnegative() })
          .strict()
          .parse(await boundedJson(request, 512));
        return json({ data: await inspectContact(env, id, admin.id, revision) });
      }
      if (request.method === "GET" && view === "detail") {
        const id = z.string().uuid().parse(url.searchParams.get("id"));
        return json({ data: await cartDetails(env, id, url.searchParams.get("archive") === "1") });
      }
      if (request.method === "PUT") {
        const input = z
          .object({
            settings: recoverySettingsSchema,
            expectedVersion: z.number().int().nonnegative(),
          })
          .parse(await boundedJson(request, 32768));
        if (
          input.settings.enabled &&
          (!env.RESEND_WEBHOOK_SECRET || !(await credential(env, "resend")))
        )
          return json(
            {
              error: {
                message:
                  "Activarea necesită Resend conectat și webhook semnat pentru livrări, respingeri și reclamații.",
              },
            },
            409,
          );
        const now = new Date().toISOString();
        const changed = await env.DB.batch([
          env.DB.prepare(
            "INSERT INTO operational_settings(key,value_json,updated_by,updated_at) SELECT 'commerce.cart-recovery',?1,?2,?3 WHERE ?4=0 OR EXISTS(SELECT 1 FROM operational_settings WHERE key='commerce.cart-recovery' AND version=?4) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json,version=version+1,updated_by=excluded.updated_by,updated_at=excluded.updated_at WHERE version=?4",
          ).bind(JSON.stringify(input.settings), admin.id, now, input.expectedVersion),
          env.DB.prepare(
            "INSERT INTO business_activity(id,actor_id,action,entity_id,created_at) SELECT ?1,?2,'cart_recovery.settings.saved','commerce.cart-recovery',?3 WHERE changes()=1",
          ).bind(crypto.randomUUID(), admin.id, now),
        ]);
        if (!changed[0].meta.changes)
          return json(
            { error: { message: "Setările au fost modificate. Reîncarcă pagina." } },
            409,
          );
        await queueCartRecoveries(env);
        return json({ data: { saved: true } });
      }
      if (request.method === "POST") {
        const p = z
            .object({
              stage: z.number().int().min(1).max(3),
              english: z.boolean().default(false),
              settings: recoverySettingsSchema.optional(),
            })
            .parse(await boundedJson(request, 32768)),
          s = p.settings ?? (await recoverySettings(env.DB)),
          catalog = await listPublicCatalog(env.DB),
          product = catalog.find((p) => p.availability === "available");
        if (!product)
          return json(
            { error: { message: "Niciun produs disponibil pentru previzualizare." } },
            409,
          );
        const draft = { customer: { name: p.english ? "friend" : "prieten drag" } },
          selection = {
            items: [{ productId: product.slug, quantity: 1 }],
            catalog,
            draft,
            extras: [],
            merchandise: Math.round((product.price ?? 0) * 100),
            total: Math.round((product.price ?? 0) * 100),
          };
        return json({
          data: renderRecoveryEmail(
            p.stage,
            s,
            selection,
            "https://cutiutamagica.eu/cos",
            "https://cutiutamagica.eu/contact",
            p.english
              ? "Preview only. No offer has been issued."
              : "Beneficiul apare doar după validarea marjei. Aceasta este o previzualizare, nu o ofertă emisă.",
            p.english,
          ),
        });
      }
      if (request.method !== "GET") return json({ error: { message: "Metodă nepermisă." } }, 405);
      const days = Math.max(1, Math.min(30, Number(url.searchParams.get("days")) || 30)),
        since = new Date(Date.now() - days * 86400_000).toISOString();
      if (view === "carts") {
        const filter = cartFilters.parse(url.searchParams.get("filter") ?? "all");
        const page = z.coerce
          .number()
          .int()
          .min(1)
          .max(100000)
          .parse(url.searchParams.get("page") ?? 1);
        return json({ data: await listCarts(env.DB, since, filter, page) });
      }
      const [settings, version, totals, mail, products, stages, recent, daily, configuration] =
        await Promise.all([
          recoverySettings(env.DB),
          env.DB.prepare(
            "SELECT version FROM operational_settings WHERE key='commerce.cart-recovery'",
          ).first<{ version: number }>(),
          env.DB.prepare(
            "SELECT count(*) carts,SUM(CASE WHEN value_bani IS NULL THEN 1 ELSE 0 END) unvalued,COALESCE(sum(value_bani),0) abandonedValue FROM cart_abandonments WHERE abandoned_at>=?1",
          )
            .bind(since)
            .first(),
          env.DB.prepare(
            `SELECT count(*) emails,SUM(CASE WHEN d.sent_at IS NOT NULL THEN 1 ELSE 0 END) sent,SUM(CASE WHEN d.clicked_at IS NOT NULL THEN 1 ELSE 0 END) clicked,
    (SELECT count(DISTINCT o.id) FROM orders o JOIN cart_recovery_deliveries x ON x.converted_order_id=o.id WHERE x.clicked_at IS NOT NULL AND x.abandonment_id IN (SELECT id FROM cart_abandonments WHERE abandoned_at>=?1) AND o.order_status!='cancelled' AND o.fulfillment_status!='returned' AND o.payment_status!='refunded' AND (o.payment_method_requested!='card' OR o.payment_status='paid')) recovered,
 (SELECT count(DISTINCT x.abandonment_id) FROM cart_recovery_deliveries x JOIN orders o ON o.id=x.converted_order_id JOIN cart_abandonments a ON a.id=x.abandonment_id WHERE a.abandoned_at>=?1 AND x.clicked_at IS NOT NULL AND o.order_status!='cancelled' AND o.fulfillment_status!='returned' AND o.payment_status!='refunded' AND (o.payment_method_requested!='card' OR o.payment_status='paid')) recoveredCarts,
    (SELECT COALESCE(sum(MAX(0,total_bani-refunded_bani)),0) FROM orders WHERE id IN(SELECT converted_order_id FROM cart_recovery_deliveries WHERE clicked_at IS NOT NULL AND abandonment_id IN (SELECT id FROM cart_abandonments WHERE abandoned_at>=?1)) AND order_status!='cancelled' AND fulfillment_status!='returned' AND payment_status!='refunded' AND (payment_method_requested!='card' OR payment_status='paid')) recoveredValue,
    (SELECT COALESCE(sum(pr.discount_bani),0) FROM promotion_redemptions pr JOIN orders o ON o.id=pr.order_id WHERE pr.promotion_code_id IN(SELECT promotion_code_id FROM cart_recovery_deliveries WHERE abandonment_id IN (SELECT id FROM cart_abandonments WHERE abandoned_at>=?1)) AND pr.status IN('reserved','consumed') AND o.order_status!='cancelled' AND o.fulfillment_status!='returned' AND o.payment_status!='refunded' AND (o.payment_method_requested!='card' OR o.payment_status='paid')) incentiveCost
    FROM cart_recovery_deliveries d WHERE d.abandonment_id IN (SELECT id FROM cart_abandonments WHERE abandoned_at>=?1)`,
          )
            .bind(since)
            .first(),
          env.DB.prepare(
            "SELECT json_extract(j.value,'$.slug') slug,COALESCE((SELECT name FROM products WHERE slug=json_extract(j.value,'$.slug')),json_extract(j.value,'$.slug')) name,SUM(CAST(json_extract(j.value,'$.quantity') AS INTEGER)) quantity,COUNT(*) carts FROM cart_abandonments a JOIN json_each(a.products_json) j WHERE a.abandoned_at>=?1 GROUP BY slug ORDER BY carts DESC LIMIT 10",
          )
            .bind(since)
            .all(),
          env.DB.prepare(
            "SELECT checkout_stage stage,count(*) carts,COALESCE(sum(value_bani),0) value FROM cart_abandonments WHERE abandoned_at>=?1 GROUP BY checkout_stage",
          )
            .bind(since)
            .all(),
          env.DB.prepare(
            "SELECT id,stage,status,cart_value_bani,incentive_bani,due_at,sent_at,delivered_at,clicked_at,reason,created_at FROM cart_recovery_deliveries WHERE created_at>=?1 ORDER BY created_at DESC LIMIT 50",
          )
            .bind(since)
            .all(),
          env.DB.prepare(
            "SELECT substr(abandoned_at,1,10) day,count(*) carts,COALESCE(sum(value_bani),0) value FROM cart_abandonments WHERE abandoned_at>=?1 GROUP BY day ORDER BY day",
          )
            .bind(since)
            .all(),
          recoveryConfiguration(env),
        ]);
      return json({
        data: {
          configuration,
          readiness: {
            resend: !!(await credential(env, "resend")),
            signedWebhook: !!env.RESEND_WEBHOOK_SECRET,
          },
          settings,
          version: version?.version ?? 0,
          days,
          totals,
          mail,
          products: products.results,
          stages: stages.results,
          recent: recent.results,
          daily: daily.results,
        },
      });
    }
    if (path === "/api/v1/cart/recovery/resume" && request.method === "POST") {
      if (request.headers.get("origin") !== url.origin)
        return json({ error: { message: "Origine nepermisă." } }, 403);
      const input = z
        .object({ token: z.string().max(200) })
        .parse(await boundedJson(request, 2048));
      const id = await verifyRecoveryToken(env, input.token, "resume");
      if (!id)
        return json(
          { error: { message: "Linkul a expirat. Poți alege din nou din catalog." } },
          410,
        );
      const delivery = await env.DB.prepare(
        "SELECT cart_id,promotion_code_id FROM cart_recovery_deliveries WHERE id=?1 AND sent_at IS NOT NULL",
      )
        .bind(id)
        .first<{ cart_id: string; promotion_code_id: string | null }>();
      const c = delivery
        ? await env.DB.prepare(
            "SELECT * FROM carts WHERE id=?1 AND status IN('active','abandoned') AND recovery_unsubscribed_at IS NULL AND expires_at>?2",
          )
            .bind(delivery.cart_id, new Date().toISOString())
            .first<RecoveryCart>()
        : null;
      if (!c)
        return json(
          { error: { message: "Selecția a expirat sau comanda a fost deja plasată." } },
          410,
        );
      const selection = await recoverySelection(env, c);
      const issuedCode = delivery?.promotion_code_id
        ? await env.DB.prepare("SELECT code FROM promotion_codes WHERE id=?1 AND status='active'")
            .bind(delivery.promotion_code_id)
            .first<{ code: string }>()
        : null;
      const code =
        issuedCode ??
        (selection.draft.promotionCode ? { code: selection.draft.promotionCode } : null);
      // Reuse the cart API. The capability restores merchandise only, never someone else's checkout identity.
      const patch = new Request(new URL("/api/v1/cart/session", url.origin), {
        method: "PUT",
        headers: {
          origin: url.origin,
          "content-type": "application/json",
          cookie: request.headers.get("cookie") ?? "",
          "cf-connecting-ip": request.headers.get("cf-connecting-ip") ?? "127.0.0.1",
        },
        body: JSON.stringify({
          clientId: crypto.randomUUID(),
          sequence: 1,
          cart: selection.items,
          ...(code ? { checkout: { promotionCode: code.code } } : {}),
        }),
      });
      let response = await handleCartSession(patch, env);
      if (
        response?.ok &&
        !((await response.clone().json()) as { data: { expiresAt: string | null } }).data.expiresAt
      ) {
        const headers = new Headers(patch.headers);
        headers.set(
          "cookie",
          (request.headers.get("cookie") ?? "")
            .split(";")
            .filter((v) => !/^(?:__Host-)?cm_cart=/.test(v.trim()))
            .join(";"),
        );
        response = await handleCartSession(
          new Request(patch.url, {
            method: "PUT",
            headers,
            body: JSON.stringify({
              clientId: crypto.randomUUID(),
              sequence: 1,
              cart: selection.items,
              ...(code ? { checkout: { promotionCode: code.code } } : {}),
            }),
          }),
          env,
        );
      }
      if (!response?.ok)
        return json({ error: { message: "Selecția nu poate fi reluată momentan." } }, 409);
      const cookie =
        response.headers.get("set-cookie")?.split(";")[0] ??
        (request.headers.get("cookie") ?? "")
          .split(";")
          .map((v) => v.trim())
          .find((v) => v.startsWith(url.protocol === "https:" ? "__Host-cm_cart=" : "cm_cart="));
      if (!cookie) return json({ error: { message: "Sesiunea nu a putut fi creată." } }, 409);
      const hash = await digestHex("SHA-256", cookie.slice(cookie.indexOf("=") + 1));
      await env.DB.batch([
        env.DB.prepare(
          "UPDATE carts SET recovery_source_id=CASE WHEN id<>?2 THEN ?2 ELSE recovery_source_id END WHERE signed_token_hash=?1 AND status IN('active','abandoned')",
        ).bind(hash, c.id),
        env.DB.prepare(
          "UPDATE cart_recovery_deliveries SET clicked_at=COALESCE(clicked_at,?2) WHERE id=?1",
        ).bind(id, new Date().toISOString()),
        env.DB.prepare("UPDATE carts SET updated_at=?2 WHERE id=?1").bind(
          c.id,
          new Date().toISOString(),
        ),
      ]);
      const headers = new Headers({
        "cache-control": "private, no-store",
        "x-robots-tag": "noindex, nofollow",
      });
      const setCookie = response.headers.get("set-cookie");
      if (setCookie) headers.set("set-cookie", setCookie);
      return Response.json(
        { data: { cart: selection.items, promotionCode: code?.code ?? null } },
        { headers },
      );
    }
    if (path === "/api/v1/cart/recovery/unsubscribe") {
      const value = url.searchParams.get("token") ?? "",
        id = await verifyRecoveryToken(env, value, "unsubscribe");
      if (!id) return json({ data: { message: "Această serie nu mai este activă." } });
      if (request.method === "GET")
        return new Response(
          `<!doctype html><html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Preferințe e-mail · Cutiuța Magică</title><body style="font:18px/1.7 Georgia;background:#f7f0e2;color:#493522;padding:40px 20px;max-width:620px;margin:auto"><h1>În ritmul tău.</h1><p>Poți opri gratuit mesajele de recuperare, fără să te conectezi în cont.</p><form method="post"><button style="font:inherit;padding:12px 24px;border-radius:24px" type="submit">Oprește mesajele de recuperare</button></form></body></html>`,
          {
            headers: {
              "content-type": "text/html;charset=utf-8",
              "cache-control": "no-store",
              "x-robots-tag": "noindex, nofollow",
              "referrer-policy": "no-referrer",
            },
          },
        );
      if (request.method !== "POST") return json({ error: { message: "Metodă nepermisă." } }, 405);
      if (request.body) await boundedBytes(request, 2048);
      const c = await env.DB.prepare(
        "SELECT c.id,c.recovery_consent_email_hash hash FROM carts c JOIN cart_recovery_deliveries d ON d.cart_id=c.id WHERE d.id=?1",
      )
        .bind(id)
        .first<{ id: string; hash: string }>();
      if (c) {
        const now = new Date().toISOString();
        const checkout = await readSetting(env.DB, "commerce.checkout", checkoutSettingsSchema);
        const expiry = new Date(Date.now() + checkout.cartRetentionHours * 3600_000).toISOString();
        await env.DB.batch([
          env.DB.prepare(
            "UPDATE carts SET recovery_unsubscribed_at=?2,recovery_consent_at=NULL,expires_at=MIN(expires_at,?3) WHERE recovery_consent_email_hash=?1",
          ).bind(c.hash, now, expiry),
          env.DB.prepare(
            "UPDATE cart_recovery_deliveries SET status='cancelled',reason='Dezabonare' WHERE cart_id IN(SELECT id FROM carts WHERE recovery_consent_email_hash=?1) AND status='pending'",
          ).bind(c.hash),
          env.DB.prepare(
            "INSERT INTO cart_recovery_suppressions(email_hash,reason,expires_at) VALUES(?1,'unsubscribed',?2) ON CONFLICT(email_hash) DO UPDATE SET reason='unsubscribed',expires_at=excluded.expires_at",
          ).bind(c.hash, new Date(Date.now() + 30 * 86400_000).toISOString()),
        ]);
      }
      return json({ data: { message: "Mesajele de recuperare au fost oprite. Îți mulțumim!" } });
    }
    return json({ error: { message: "Resursă indisponibilă." } }, 404);
  } catch (error) {
    const status =
      (error as { statusCode?: number; status?: number }).statusCode ??
      (error as { status?: number }).status;
    if (error instanceof z.ZodError)
      return json({ error: { message: error.issues[0]?.message ?? "Date nevalide." } }, 400);
    return json(
      {
        error: {
          message: status === 403 ? "Acces nepermis." : "Operațiunea nu este disponibilă momentan.",
        },
      },
      status && [400, 401, 403, 413].includes(status) ? status : 503,
    );
  }
}
