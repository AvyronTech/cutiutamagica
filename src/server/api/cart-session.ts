import { CART_WITH_ARTWORK_MAX_BYTES } from "@/lib/magic-card-order";
import {
  recoverySettings,
  syncCartRecovery,
  attributeCartRecovery,
} from "../services/cart-recovery";
import {
  cartSessionPatchSchema,
  cartVisitSchema,
  type CheckoutDraft,
  type CartSessionSnapshot,
} from "@/lib/cart-session-contracts";
import { currentReviewer } from "@/server/review-accounts";
import { checkoutSettingsSchema } from "@/lib/checkout-settings";
import { readSetting, encryptSecretValue, decryptSecretValue } from "../services/growth-settings";
import { digestHex, type CommerceEnv } from "../integrations/provider-runtime";
import { boundedJson } from "./bounded-json";
import { z } from "zod";

type Row = {
  id: string;
  account_id: string | null;
  checkout_ciphertext: string | null;
  checkout_iv: string | null;
  draft_revision: number;
  client_versions_json: string;
  cart_hash: string | null;
  expires_at: string;
  status: string;
  recovery_consent_at?: string | null;
  recovery_consent_email_hash?: string | null;
};
const empty = (): CartSessionSnapshot => ({
  checkout: null,
  cart: [],
  revision: 0,
  accountId: null,
  expiresAt: null,
});
const json = (data: unknown, status = 200, cookie?: string) =>
  Response.json(data, {
    status,
    headers: {
      "cache-control": "private, no-store",
      vary: "Cookie",
      "x-robots-tag": "noindex, nofollow",
      ...(cookie ? { "set-cookie": cookie } : {}),
    },
  });
function token(request: Request) {
  const names = new URL(request.url).protocol === "https:" ? ["__Host-cm_cart"] : ["cm_cart"];
  for (const name of names) {
    const matches = (request.headers.get("cookie") ?? "")
      .split(";")
      .map((v) => v.trim())
      .filter((v) => v.startsWith(name + "="));
    if (matches.length !== 1) return null;
    const t = matches[0]?.slice(name.length + 1);
    if (t && /^[a-f0-9]{64}$/.test(t)) return t;
  }
  return null;
}
function sessionCookie(request: Request, value: string, hours: number) {
  const secure = new URL(request.url).protocol === "https:";
  return `${secure ? "__Host-cm_cart" : "cm_cart"}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${hours * 3600}${secure ? "; Secure" : ""}`;
}
async function readRow(request: Request, env: CommerceEnv) {
  const t = token(request);
  if (!t) return null;
  return env.DB.prepare(
    "SELECT id,account_id,checkout_ciphertext,checkout_iv,draft_revision,client_versions_json,cart_hash,expires_at,status,recovery_consent_at,recovery_consent_email_hash FROM carts WHERE signed_token_hash=?1 AND expires_at>?2 AND status IN('active','abandoned','converted')",
  )
    .bind(await digestHex("SHA-256", t), new Date().toISOString())
    .first<Row>();
}
async function checkout(row: Row, env: CommerceEnv): Promise<CheckoutDraft | null> {
  if (!row.checkout_ciphertext || !row.checkout_iv) return null;
  const text = await decryptSecretValue(
    env,
    { ciphertext: row.checkout_ciphertext, iv: row.checkout_iv },
    "cart-session:" + row.id,
  );
  return JSON.parse(text);
}
async function snapshot(row: Row, env: CommerceEnv): Promise<CartSessionSnapshot> {
  const lines = await env.DB.prepare(
    "SELECT p.slug,ci.quantity,ci.personalization_json FROM cart_items ci JOIN product_variants v ON v.id=ci.variant_id JOIN products p ON p.id=v.product_id WHERE ci.cart_id=?1 ORDER BY ci.created_at,ci.id",
  )
    .bind(row.id)
    .all<{ slug: string; quantity: number; personalization_json: string }>();
  const draft = await checkout(row, env);
  return {
    checkout: draft ? { ...draft, recoveryConsent: !!row.recovery_consent_at } : null,
    cart: lines.results.map((l) => ({
      productId: l.slug,
      quantity: l.quantity,
      fragranceUnits: JSON.parse(l.personalization_json).fragranceUnits ?? [],
      ...(JSON.parse(l.personalization_json).extras?.length
        ? { extras: JSON.parse(l.personalization_json).extras }
        : {}),
    })),
    revision: row.draft_revision,
    accountId: row.account_id,
    expiresAt: row.expires_at,
  };
}
export async function handleCartSession(
  request: Request,
  env: CommerceEnv,
): Promise<Response | null> {
  if (new URL(request.url).pathname !== "/api/v1/cart/session") return null;
  if (!["GET", "PUT", "DELETE"].includes(request.method))
    return json({ error: { message: "Metodă nepermisă." } }, 405);
  if (request.method !== "GET" && request.headers.get("origin") !== new URL(request.url).origin)
    return json({ error: { message: "Origine nepermisă." } }, 403);
  try {
    const reviewer = await currentReviewer(request, env);
    let row = await readRow(request, env);
    if (row?.status === "converted")
      return json({ data: empty() }, 200, sessionCookie(request, "", 0));
    if (row?.account_id && row.account_id !== reviewer?.id) row = null;
    if (request.method === "GET") {
      if (!row) return json({ data: empty() });
      const data = await snapshot(row, env);
      if (
        reviewer &&
        !row.account_id &&
        data.checkout?.customer?.email &&
        data.checkout.customer.email.trim().toLowerCase() !== reviewer.email.toLowerCase()
      )
        return json({ data: empty() });
      return json({ data });
    }
    if (request.method === "DELETE") {
      if (row) await env.DB.prepare("DELETE FROM carts WHERE id=?1").bind(row.id).run();
      return json({ data: empty() }, 200, sessionCookie(request, "", 0));
    }
    if (!env.INTEGRATION_ENCRYPTION_KEY) throw new Error("Cart encryption unavailable");
    const key = `cart:save:${await digestHex("SHA-256", request.headers.get("cf-connecting-ip") ?? "local")}:${Math.floor(Date.now() / 60_000)}`;
    const rate = Number((await env.CACHE.get(key)) ?? 0);
    if (rate >= 180)
      return json({ error: { message: "Reîncearcă salvarea în câteva clipe." } }, 429);
    await env.CACHE.put(key, String(rate + 1), { expirationTtl: 120 });
    if (new URL(request.url).searchParams.get("visit") === "1") {
      const sample = z
        .object({ revision: z.number().int().positive(), visit: cartVisitSchema.nullable() })
        .strict()
        .safeParse(await boundedJson(request, 512));
      if (!sample.success) return json({ error: { message: "Rezumat invalid." } }, 400);
      if (row)
        await env.DB.prepare(
          "UPDATE carts SET visit_summary_json=?1 WHERE id=?2 AND draft_revision=?3 AND status IN ('active','abandoned') AND expires_at>?4",
        )
          .bind(
            sample.data.visit
              ? JSON.stringify({ ...sample.data.visit, at: new Date().toISOString() })
              : null,
            row.id,
            sample.data.revision,
            new Date().toISOString(),
          )
          .run();
      return json({ data: { received: true } });
    }
    const parsed = cartSessionPatchSchema.safeParse(
      await boundedJson(request, CART_WITH_ARTWORK_MAX_BYTES),
    );
    if (!parsed.success)
      return json({ error: { message: "Progresul nu a putut fi salvat. Verifică datele." } }, 400);
    const settings = await readSetting(env.DB, "commerce.checkout", checkoutSettingsSchema);
    let cookie: string | undefined;
    if (row && reviewer && !row.account_id) {
      const old = await checkout(row, env);
      if (
        old?.customer?.email &&
        old.customer.email.trim().toLowerCase() !== reviewer.email.toLowerCase()
      )
        row = null;
    }
    if (!row) {
      const raw = Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
        n.toString(16).padStart(2, "0"),
      ).join("");
      const id = crypto.randomUUID();
      const expires = new Date(Date.now() + settings.cartRetentionHours * 3600_000).toISOString();
      await env.DB.prepare(
        "INSERT INTO carts(id,channel_id,signed_token_hash,expires_at,account_id) VALUES(?1,'channel_website',?2,?3,?4)",
      )
        .bind(id, await digestHex("SHA-256", raw), expires, reviewer?.id ?? null)
        .run();
      row = {
        id,
        account_id: reviewer?.id ?? null,
        checkout_ciphertext: null,
        checkout_iv: null,
        draft_revision: 0,
        client_versions_json: "{}",
        cart_hash: null,
        expires_at: expires,
        status: "active",
      };
      cookie = sessionCookie(request, raw, settings.cartRetentionHours);
    }
    if (!row) throw new Error("Cart not initialized");
    const patch = parsed.data;
    for (let attempt = 0; attempt < 3; attempt++) {
      const versions = JSON.parse(row.client_versions_json) as Record<string, number>;
      if ((versions[patch.clientId] ?? 0) >= patch.sequence)
        return json({ data: await snapshot(row, env) }, 200, cookie);
      versions[patch.clientId] = patch.sequence;
      const bounded = Object.fromEntries(Object.entries(versions).slice(-32));
      const old = await checkout(row, env);
      const next: CheckoutDraft = {
        ...old,
        ...patch.checkout,
        ...(old?.customer || patch.checkout?.customer
          ? { customer: { ...old?.customer, ...patch.checkout?.customer } }
          : {}),
      };
      const recovery = next.recoveryConsent === true ? await recoverySettings(env.DB) : null;
      const validRecoveryEmail = z.string().email().safeParse(next.customer?.email?.trim()).success;
      const consentBound =
        next.recoveryConsent === true &&
        validRecoveryEmail &&
        (patch.checkout?.recoveryConsent === true ||
          (row.recovery_consent_at &&
            row.recovery_consent_email_hash ===
              (await digestHex("SHA-256", next.customer!.email!.trim().toLowerCase()))));
      const recoveryHours =
        consentBound && recovery?.enabled && recovery.legalAcknowledged
          ? recovery.retentionDays * 24
          : settings.cartRetentionHours;
      const sealed = await encryptSecretValue(env, JSON.stringify(next), "cart-session:" + row.id);
      const now = new Date().toISOString(),
        expires = new Date(
          Math.min(
            Date.now() + recoveryHours * 3600_000,
            consentBound && recovery?.enabled && recovery.legalAcknowledged
              ? Date.parse(row.recovery_consent_at ?? now) + 30 * 86400_000
              : Infinity,
          ),
        ).toISOString(),
        writeId = crypto.randomUUID();
      const cartHash = patch.cart
        ? await digestHex("SHA-256", JSON.stringify(patch.cart))
        : row.cart_hash;
      const statements = [
        env.DB.prepare(
          "UPDATE carts SET checkout_ciphertext=?1,checkout_iv=?2,has_email=?3,account_id=COALESCE(account_id,?4),draft_revision=draft_revision+1,client_versions_json=?5,cart_hash=?6,last_write_id=?7,status='active',updated_at=?8,expires_at=?9,checkout_started_at=CASE WHEN ?12=1 THEN COALESCE(checkout_started_at,?8) ELSE checkout_started_at END,checkout_stage=?13,visit_summary_json=?14 WHERE id=?10 AND draft_revision=?11 AND status IN('active','abandoned')",
        ).bind(
          sealed.ciphertext,
          sealed.iv,
          z.string().email().safeParse(next.customer?.email?.trim()).success ? 1 : 0,
          reviewer?.id ?? null,
          JSON.stringify(bounded),
          cartHash,
          writeId,
          now,
          expires,
          row.id,
          row.draft_revision,
          patch.checkout?.customer ? 1 : 0,
          next.customer?.address && next.customer.city
            ? "payment"
            : next.customer?.address
              ? "delivery"
              : next.customer?.email
                ? "contact"
                : "cart",
          patch.visit ? JSON.stringify({ ...patch.visit, at: now }) : null,
        ),
      ];
      if (patch.cart && cartHash !== row.cart_hash) {
        const slugs = patch.cart.map((i) => i.productId);
        const variants = slugs.length
          ? (
              await env.DB.prepare(
                `SELECT p.slug,v.id FROM products p JOIN product_variants v ON v.id=(SELECT id FROM product_variants WHERE product_id=p.id AND status='active' ORDER BY sort_order,created_at LIMIT 1) WHERE p.slug IN(${slugs.map((_, index) => "?" + (index + 1)).join(",")}) AND p.product_type='music_box'`,
              )
                .bind(...slugs)
                .all<{ slug: string; id: string }>()
            ).results
          : [];
        if (variants.length !== slugs.length)
          return json(
            { error: { message: "Un produs salvat nu mai este disponibil." } },
            409,
            cookie,
          );
        const ids = variants.map((v) => row!.id + ":" + v.id);
        statements.push(
          env.DB.prepare(
            `DELETE FROM cart_items WHERE cart_id=?1 AND EXISTS(SELECT 1 FROM carts WHERE id=?1 AND last_write_id=?2)${ids.length ? ` AND id NOT IN(${ids.map((_, index) => "?" + (index + 3)).join(",")})` : ""}`,
          ).bind(row.id, writeId, ...ids),
        );
        for (const item of patch.cart) {
          const variant = variants.find((v) => v.slug === item.productId)!;
          statements.push(
            env.DB.prepare(
              "INSERT INTO cart_items(id,cart_id,variant_id,quantity,personalization_json) SELECT ?1,?2,?3,?4,?5 WHERE EXISTS(SELECT 1 FROM carts WHERE id=?2 AND last_write_id=?6) ON CONFLICT(id) DO UPDATE SET quantity=excluded.quantity,personalization_json=excluded.personalization_json,updated_at=?7",
            ).bind(
              row.id + ":" + variant.id,
              row.id,
              variant.id,
              item.quantity,
              JSON.stringify({
                fragranceUnits: item.fragranceUnits ?? [],
                ...(item.extras?.length ? { extras: item.extras } : {}),
              }),
              writeId,
              now,
            ),
          );
        }
      }
      const result = await env.DB.batch(statements);
      if (result[0].meta.changes) {
        row = {
          ...row,
          checkout_ciphertext: sealed.ciphertext,
          checkout_iv: sealed.iv,
          draft_revision: row.draft_revision + 1,
          client_versions_json: JSON.stringify(bounded),
          cart_hash: cartHash,
          expires_at: expires,
          account_id: row.account_id ?? reviewer?.id ?? null,
        };
        if (patch.checkout?.recoveryConsent === true || row.recovery_consent_at) {
          await syncCartRecovery(env, row.id, patch.checkout?.recoveryConsent, row.draft_revision);
          const consentRow = await env.DB.prepare(
            "SELECT recovery_consent_at,recovery_consent_email_hash FROM carts WHERE id=?1",
          )
            .bind(row.id)
            .first<{
              recovery_consent_at: string | null;
              recovery_consent_email_hash: string | null;
            }>();
          row = { ...row, ...consentRow };
        }
        return json(
          { data: await snapshot(row, env) },
          200,
          cookie
            ? cookie.replace(
                /Max-Age=\d+/,
                `Max-Age=${Math.max(0, Math.floor((Date.parse(expires) - Date.now()) / 1000))}`,
              )
            : sessionCookie(
                request,
                token(request)!,
                Math.max(0, Math.floor((Date.parse(expires) - Date.now()) / 1000)) / 3600,
              ),
        );
      }
      const fresh: Row | null = await env.DB.prepare("SELECT * FROM carts WHERE id=?1")
        .bind(row.id)
        .first<Row>();
      if (!fresh)
        return json({ error: { message: "Progresul a expirat. Reîncarcă pagina." } }, 409);
      if (fresh.status === "converted")
        return json({ data: empty() }, 200, sessionCookie(request, "", 0));
      row = fresh;
    }
    return json({ error: { message: "Salvarea este în curs. Reîncearcă." } }, 409);
  } catch (error) {
    const status = (error as { statusCode?: number })?.statusCode;
    if (status && [400, 413, 415].includes(status))
      return json({ error: { message: "Datele trimise nu sunt valide." } }, status);
    return json(
      {
        error: {
          message: "Progresul nu poate fi salvat momentan. Datele din pagină rămân disponibile.",
        },
      },
      503,
    );
  }
}
export async function convertCartSession(request: Request, env: CommerceEnv, orderId: string) {
  const row = await readRow(request, env);
  const account = await currentReviewer(request, env);
  if (row && (!row.account_id || row.account_id === account?.id)) {
    await attributeCartRecovery(env, row.id, orderId);
    await env.DB.prepare(
      "UPDATE carts SET status='converted',converted_order_id=?1,checkout_ciphertext=NULL,checkout_iv=NULL,has_email=0 WHERE id=?2",
    )
      .bind(orderId, row.id)
      .run();
  }
}
export async function expireCartSessions(env: CommerceEnv) {
  const settings = await readSetting(env.DB, "commerce.checkout", checkoutSettingsSchema);
  const now = new Date().toISOString(),
    before = new Date(Date.now() - settings.cartAbandonAfterHours * 3600_000).toISOString();
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE carts SET status='abandoned' WHERE status='active' AND has_email=1 AND updated_at<?1 AND expires_at>?2",
    ).bind(before, now),
    env.DB.prepare("DELETE FROM carts WHERE expires_at<=?1").bind(now),
    env.DB.prepare("DELETE FROM order_gifts WHERE expires_at<=?1").bind(now),
    env.DB.prepare(
      "UPDATE magic_vote_candidates SET archived_votes=archived_votes+(SELECT COUNT(*) FROM magic_vote_ballots b WHERE b.candidate_id=magic_vote_candidates.id AND datetime(b.created_at)<datetime('now','-90 days'))",
    ),
    env.DB.prepare(
      "DELETE FROM magic_vote_ballots WHERE datetime(created_at)<datetime('now','-90 days')",
    ),
  ]);
}
