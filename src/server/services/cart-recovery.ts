import { recoverySelectionKey } from "@/lib/magic-cart";
import { readExtraMagic } from "./cart-extra-magic";
import englishCopy from "@/i18n/en.json";
import {
  recoverySettingsSchema,
  RECOVERY_DELAYS,
  RECOVERY_CONSENT_VERSION,
  affordableRecoveryBenefit,
  type RecoverySettings,
} from "@/lib/cart-recovery-contracts";
import type { CheckoutDraft, SessionCartItem } from "@/lib/cart-session-contracts";
import { readSetting, decryptSecretValue } from "./growth-settings";
import { digestHex, hmacHex, type CommerceEnv } from "../integrations/provider-runtime";
import { checkoutSubtotal, checkoutFragranceTotal } from "../db/order.repository";
import { listPublicCatalog } from "../db/catalog.repository";
import { sendEmail, EmailDeliveryUncertainError } from "../integrations/resend";
import { escapeEmailHtml as esc, renderEmailTemplate, getEmailSettings } from "./email-center";
import { productPath } from "@/lib/product-url";
import { PHONE_DISPLAY, PHONE_TEL } from "@/lib/whatsapp";
export const recoverySettings = (db: D1Database) =>
  readSetting(db, "commerce.cart-recovery", recoverySettingsSchema);
export type RecoveryCart = {
  id: string;
  status: string;
  expires_at: string;
  updated_at: string;
  created_at: string;
  checkout_ciphertext: string | null;
  checkout_iv: string | null;
  recovery_consent_at: string | null;
  recovery_consent_email_hash: string | null;
  recovery_unsubscribed_at: string | null;
  checkout_started_at: string | null;
  recovery_source_id: string | null;
  checkout_stage: string;
  account_id: string | null;
  draft_revision: number;
};
export async function recoveryDraft(env: CommerceEnv, cart: RecoveryCart): Promise<CheckoutDraft> {
  return cart.checkout_ciphertext && cart.checkout_iv
    ? JSON.parse(
        await decryptSecretValue(
          env,
          { ciphertext: cart.checkout_ciphertext, iv: cart.checkout_iv },
          "cart-session:" + cart.id,
        ),
      )
    : {};
}
export async function recoveryLines(db: D1Database, id: string): Promise<SessionCartItem[]> {
  const r = await db
    .prepare(
      "SELECT p.slug,ci.quantity,ci.personalization_json FROM cart_items ci JOIN product_variants v ON v.id=ci.variant_id JOIN products p ON p.id=v.product_id WHERE ci.cart_id=?1 ORDER BY p.slug",
    )
    .bind(id)
    .all<{ slug: string; quantity: number; personalization_json: string }>();
  return r.results.map((l) => ({
    productId: l.slug,
    quantity: l.quantity,
    fragranceUnits: JSON.parse(l.personalization_json).fragranceUnits ?? [],
    extras: JSON.parse(l.personalization_json).extras ?? [],
  }));
}
export const recoveryEmailHash = (email: string) =>
  digestHex("SHA-256", email.trim().toLowerCase());
export async function recoveryToken(
  env: CommerceEnv,
  id: string,
  purpose: "resume" | "unsubscribe",
  expires: number,
) {
  const payload = `${id}.${expires}.${purpose}`;
  return `${id}.${expires}.${await hmacHex(env.INTEGRATION_ENCRYPTION_KEY!, payload)}`;
}
export async function verifyRecoveryToken(
  env: CommerceEnv,
  token: string,
  purpose: "resume" | "unsubscribe",
  now = Date.now(),
) {
  const m = /^([a-f0-9-]{36})\.(\d{10,13})\.([a-f0-9]{64})$/.exec(token);
  if (!m || Number(m[2]) < now) return null;
  const expected = await recoveryToken(env, m[1], purpose, Number(m[2]));
  let mismatch = expected.length ^ token.length;
  for (let i = 0; i < expected.length; i++)
    mismatch |= expected.charCodeAt(i) ^ (token.charCodeAt(i) || 0);
  return mismatch ? null : m[1];
}
export async function syncCartRecovery(
  env: CommerceEnv,
  id: string,
  explicitConsent: boolean | undefined,
  revision: number,
) {
  const c = await env.DB.prepare("SELECT * FROM carts WHERE id=?1").bind(id).first<RecoveryCart>();
  if (!c || !["active", "abandoned"].includes(c.status)) return;
  const draft = await recoveryDraft(env, c),
    email = draft.customer?.email?.trim().toLowerCase() ?? "";
  const valid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email),
    hash = valid ? await recoveryEmailHash(email) : null,
    s = await recoverySettings(env.DB);
  const consent =
    valid &&
    draft.recoveryConsent === true &&
    s.enabled &&
    s.legalAcknowledged &&
    (explicitConsent === true || (c.recovery_consent_at && hash === c.recovery_consent_email_hash));
  const now = new Date().toISOString();
  const stage =
    draft.paymentMethod && draft.customer?.address && draft.customer.city
      ? "payment"
      : draft.customer?.address
        ? "delivery"
        : valid
          ? "contact"
          : "cart";
  await env.DB.prepare(
    `UPDATE carts SET recovery_consent_at=CASE WHEN ?2=1 THEN COALESCE(recovery_consent_at,?3) ELSE NULL END,recovery_consent_version=CASE WHEN ?2=1 THEN ?4 ELSE NULL END,recovery_consent_email_hash=CASE WHEN ?2=1 THEN ?5 ELSE NULL END,recovery_consent_revision=CASE WHEN ?2=1 THEN CASE WHEN ?7=1 THEN ?6 ELSE COALESCE(recovery_consent_revision,?6) END ELSE NULL END,recovery_unsubscribed_at=CASE WHEN ?2=1 AND ?7=1 THEN NULL WHEN ?2=0 AND recovery_consent_at IS NOT NULL THEN ?3 ELSE recovery_unsubscribed_at END,checkout_started_at=CASE WHEN ?8=1 THEN COALESCE(checkout_started_at,?3) ELSE checkout_started_at END,checkout_stage=?9 WHERE id=?1 AND draft_revision=?6 AND status IN('active','abandoned')`,
  )
    .bind(
      id,
      consent ? 1 : 0,
      now,
      RECOVERY_CONSENT_VERSION,
      hash,
      revision,
      explicitConsent === true ? 1 : 0,
      draft.customer ? 1 : 0,
      stage,
    )
    .run();
  if (!consent) {
    await env.DB.prepare(
      "UPDATE cart_recovery_deliveries SET status='cancelled',reason='Acord absent sau retras' WHERE cart_id=?1 AND status IN('pending','failed')",
    )
      .bind(id)
      .run();
    return;
  }
  // One series per cart: edits do not recreate or resend earlier stages.
  for (let stage = 1; stage <= 3; stage++)
    await env.DB.prepare(
      "INSERT OR IGNORE INTO cart_recovery_deliveries(id,cart_id,stage,due_at) VALUES(?1,?2,?3,?4)",
    )
      .bind(
        crypto.randomUUID(),
        id,
        stage,
        new Date(Date.parse(c.updated_at) + RECOVERY_DELAYS[stage - 1] * 1000).toISOString(),
      )
      .run();
  await queueCartRecoveries(env, id);
}
export async function queueCartRecoveries(env: CommerceEnv, cartId?: string) {
  if (env.APP_ENV !== "production") return;
  const s = await recoverySettings(env.DB);
  if (!s.enabled || !s.legalAcknowledged) return;
  const now = new Date().toISOString();
  const rows = await env.DB.prepare(
    "SELECT id,due_at FROM cart_recovery_deliveries WHERE status='pending' AND (queued_until IS NULL OR queued_until<?1) AND (?2 IS NULL OR cart_id=?2) ORDER BY due_at LIMIT 20",
  )
    .bind(now, cartId ?? null)
    .all<{ id: string; due_at: string }>();
  for (const row of rows.results) {
    const delay = Math.min(
        43200,
        Math.max(1, Math.ceil((Date.parse(row.due_at) - Date.now()) / 1000)),
      ),
      until = new Date(Date.now() + (delay + 3600) * 1000).toISOString();
    const claimed = await env.DB.prepare(
      "UPDATE cart_recovery_deliveries SET queued_until=?2 WHERE id=?1 AND status='pending' AND (queued_until IS NULL OR queued_until<?3)",
    )
      .bind(row.id, until, now)
      .run();
    if (claimed.meta.changes)
      try {
        await env.COMMERCE_EVENTS.send(
          { version: 7, type: "cart.recovery", deliveryId: row.id },
          { delaySeconds: delay },
        );
      } catch {
        await env.DB.prepare(
          "UPDATE cart_recovery_deliveries SET queued_until=NULL WHERE id=?1 AND queued_until=?2",
        )
          .bind(row.id, until)
          .run();
      }
  }
}
export async function observeAbandonedCarts(env: CommerceEnv, now = new Date()) {
  const cutoff = new Date(now.getTime() - 3600_000).toISOString();
  const rows = await env.DB.prepare(
    "SELECT id,checkout_stage,updated_at FROM carts c WHERE channel_id='channel_website' AND status IN('active','abandoned') AND checkout_started_at IS NOT NULL AND updated_at<=?1 AND expires_at>?2 AND EXISTS(SELECT 1 FROM cart_items WHERE cart_id=c.id) AND NOT EXISTS(SELECT 1 FROM cart_abandonments WHERE cart_id=COALESCE(c.recovery_source_id,c.id)) ORDER BY updated_at LIMIT 50",
  )
    .bind(cutoff, now.toISOString())
    .all<{ id: string; checkout_stage: string; updated_at: string }>();
  for (const c of rows.results)
    try {
      const lines = await recoveryLines(env.DB, c.id);
      let value: number | null = null;
      try {
        value =
          (await checkoutSubtotal(env.DB, lines)) + (await checkoutFragranceTotal(env.DB, lines));
      } catch {
        /* Count the real abandoned selection; unavailable prices are omitted from the monetary sum. */
      }
      await env.DB.batch([
        env.DB.prepare(
          "INSERT OR IGNORE INTO cart_abandonments(id,cart_id,abandoned_at,checkout_stage,value_bani,products_json) VALUES(?1,?2,?3,?4,?5,?6)",
        ).bind(
          crypto.randomUUID(),
          c.id,
          new Date(Date.parse(c.updated_at) + 3600_000).toISOString(),
          c.checkout_stage,
          value,
          JSON.stringify(lines.map((l) => ({ slug: l.productId, quantity: l.quantity }))),
        ),
        env.DB.prepare(
          "UPDATE carts SET status='abandoned',abandoned_at=COALESCE(abandoned_at,?2) WHERE id=?1 AND updated_at<=?3 AND status='active'",
        ).bind(c.id, now.toISOString(), cutoff),
      ]);
    } catch {
      /* Unavailable selections are not valued as sellable merchandise. */
    }
  await env.DB.batch([
    env.DB.prepare("DELETE FROM cart_recovery_suppressions WHERE expires_at<=?1").bind(
      now.toISOString(),
    ),
    env.DB.prepare("DELETE FROM cart_recovery_deliveries WHERE created_at<?1").bind(
      new Date(now.getTime() - 31 * 86400_000).toISOString(),
    ),
    env.DB.prepare("DELETE FROM cart_abandonments WHERE abandoned_at<?1").bind(
      new Date(now.getTime() - 31 * 86400_000).toISOString(),
    ),
    env.DB.prepare(
      "UPDATE promotion_codes SET status='disabled' WHERE id IN(SELECT promotion_code_id FROM cart_recovery_incentives WHERE expires_at<=?1) AND status='active'",
    ).bind(now.toISOString()),
  ]);
  await env.DB.prepare(
    "UPDATE cart_recovery_deliveries SET status='uncertain',reason='Procesare întreruptă; verifică furnizorul' WHERE status='processing' AND claimed_at<?1",
  )
    .bind(new Date(now.getTime() - 20 * 60_000).toISOString())
    .run();
  await queueCartRecoveries(env);
}
export async function recoverySelection(env: CommerceEnv, cart: RecoveryCart) {
  const items = await recoveryLines(env.DB, cart.id),
    catalog = await listPublicCatalog(env.DB),
    draft = await recoveryDraft(env, cart);
  if (
    !items.length ||
    items.some((i) => {
      const p = catalog.find((p) => p.slug === i.productId);
      return !p || p.availability !== "available" || i.quantity > (p.purchaseLimit ?? 5);
    })
  )
    throw Error("Selecția nu mai este disponibilă integral.");
  const merchandise = await checkoutSubtotal(env.DB, items),
    fragrance = await checkoutFragranceTotal(env.DB, items);
  let eligibleMerchandise = merchandise;
  if (draft.promotionCode) {
    try {
      eligibleMerchandise = await checkoutSubtotal(env.DB, items, draft.promotionCode, {
        email: draft.customer?.email ?? "",
        phone: draft.customer?.phone ?? "",
        reviewAccountId: cart.account_id ?? undefined,
      });
    } catch {
      // An expired or ineligible code never becomes a promised discount in a reminder.
      delete draft.promotionCode;
    }
  }
  return {
    items,
    catalog,
    draft,
    merchandise,
    extras: await readExtraMagic(env.DB),
    total: eligibleMerchandise + fragrance,
  };
}
export function renderRecoveryEmail(
  stage: number,
  s: RecoverySettings,
  selection: Awaited<ReturnType<typeof recoverySelection>>,
  resumeUrl: string,
  unsubscribeUrl: string,
  benefit = "",
  english = false,
) {
  const money = (b: number) =>
      new Intl.NumberFormat(english ? "en-GB" : "ro-RO", {
        style: "currency",
        currency: "RON",
      }).format(b / 100),
    products = selection.items.map((i) => ({
      ...selection.catalog.find((p) => p.slug === i.productId)!,
      quantity: i.quantity,
      fragranceCount: i.fragranceUnits?.length ?? 0,
      extraNames: (i.extras ?? [])
        .map((e) => {
          const option = selection.extras?.find((o) => o.id === e.id);
          return option
            ? (english
                ? ((englishCopy as Record<string, string>)[option.name] ?? option.name)
                : option.name) +
                " · " +
                (e.id === "extra-priority" ? 1 : e.units.length)
            : "";
        })
        .filter(Boolean),
    }));
  if (english)
    for (const product of products)
      product.name =
        (englishCopy as Record<string, string>)[product.name.trim().replace(/\s+/g, " ")] ??
        product.name;
  const first =
    selection.draft.customer?.name?.trim().split(/\s+/)[0] || (english ? "friend" : "prieten drag");
  const values = {
    first_name: first,
    product_names: products.map((p) => p.name).join(", "),
    selection_total: `${english ? "Merchandise total, before delivery" : "Total selecție, fără transport"}: ${money(selection.total)}`,
    benefit,
  };
  const template = s.stages[stage - 1];
  const rendered = renderEmailTemplate(
    { subjectTemplate: template.subject, textTemplate: template.body },
    values,
  );
  let subject = english
    ? [
        "Your musical story is waiting.",
        "A small gift, a melody to keep.",
        "A little benefit for your musical story.",
      ][stage - 1]
    : rendered.subject;
  let text = english
    ? `Hi, ${first}!\n\n${stage === 1 ? "Your selection is saved, ready whenever you have a moment to return." : stage === 2 ? "Wood, a hand crank and a melody: no batteries, just a small moment to enjoy. Product pages feature real audio samples and published customer reviews where available. Courier and easybox options are confirmed at checkout." : "A little benefit for your selection — choose at your own pace. This is the last message in this series."}\n\n${products.map((p) => `${p.quantity} × ${p.name}${p.extraNames.length ? "\n" + p.extraNames.join("\n") : ""}`).join("\n")}\n\n${values.selection_total}\n${benefit}`
    : rendered.text;
  if (english && template.subjectEn)
    subject = renderEmailTemplate(
      { subjectTemplate: template.subjectEn, textTemplate: "" },
      values,
    ).subject;
  if (english && template.bodyEn)
    text = renderEmailTemplate({ subjectTemplate: "", textTemplate: template.bodyEn }, values).text;
  const image = (src: string | null) => {
    try {
      const u = new URL(src || "/icon-512.png", "https://cutiutamagica.eu");
      return u.origin === "https://cutiutamagica.eu"
        ? u.href
        : "https://cutiutamagica.eu/icon-512.png";
    } catch {
      return "https://cutiutamagica.eu/icon-512.png";
    }
  };
  const cards = products
    .map(
      (p) =>
        `<tr><td style="padding:16px 0;border-bottom:1px solid #d8c8a9;width:110px"><a href="https://cutiutamagica.eu${productPath(p.slug)}"><img src="${esc(image(p.imageUrl))}" width="96" height="96" alt="${esc(p.name)}" style="display:block;border-radius:12px;object-fit:cover"></a></td><td style="padding:16px 8px;font-size:16px;border-bottom:1px solid #d8c8a9"><strong>${esc(p.name)}</strong><br>${p.quantity} ${english ? "piece(s)" : "buc."}${p.melody ? `<br><span style="color:#66543e">${esc(p.melody)}</span>` : ""}${p.extraNames.map((name) => `<br><span style="color:#66543e">${esc(name)}</span>`).join("")}${p.fragranceCount ? `<br><span style="color:#66543e">${english ? "Atelier fragrance" : "Parfum de atelier"} · ${p.fragranceCount} ${english ? "piece(s)" : "buc."}</span>` : ""}</td></tr>`,
    )
    .join("");
  const paragraphs = text
    .split(/\n\n+/)
    .map(
      (p) =>
        `<p style="font-size:16px;line-height:1.75;margin:0 0 18px">${esc(p).replaceAll("\n", "<br>")}</p>`,
    )
    .join("");
  return {
    subject,
    text: `${text}\n\n${english ? "Resume your selection" : "Reia selecția"}: ${resumeUrl}\n\nCutiuța Magică · contact@cutiutamagica.eu · ${PHONE_DISPLAY}\n${english ? "Unsubscribe" : "Dezabonare"}: ${unsubscribeUrl}`,
    html: `<!doctype html><html lang="${english ? "en" : "ro"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head><body style="margin:0;background:#eee7db;color:#3b2b21"><div style="display:none;max-height:0;overflow:hidden">${esc(subject)}</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="600" style="width:100%;max-width:600px;background:#fffaf2;border-radius:20px" cellspacing="0" cellpadding="0"><tr><td style="padding:28px 24px;font-family:Georgia,serif"><p style="font-size:12px;letter-spacing:3px;color:#66543e">CUTIUȚA MAGICĂ</p><h1 style="font-weight:400;font-size:30px;line-height:1.25">${esc(subject)}</h1>${paragraphs}<table role="presentation" width="100%">${cards}</table><p style="margin:26px 0"><a href="${esc(resumeUrl)}" style="display:inline-block;background:#493522;color:#fff4de;padding:15px 25px;border-radius:28px;text-decoration:none;font:16px Arial,sans-serif">${english ? "Resume my selection" : "Reia selecția mea"} →</a></p><p style="font:13px/1.7 Arial,sans-serif;color:#66543e">${english ? "Prices and availability are checked again when you return. " : "Prețurile și disponibilitatea se verifică din nou la revenire."}</p><hr style="border:0;border-top:1px solid #d8c8a9"><p style="font:13px/1.8 Arial,sans-serif">${english ? "Warmly," : "Cu drag,"}<br><strong>Cutiuța Magică</strong><br>O melodie. O poveste.<br><a style="color:#66543e" href="mailto:contact@cutiutamagica.eu">contact@cutiutamagica.eu</a> · <a style="color:#66543e" href="tel:${PHONE_TEL}">${PHONE_DISPLAY}</a><br>DIGITAL ECOTECH SOLUTIONS S.R.L.<br><a style="color:#66543e" href="${esc(unsubscribeUrl)}">${english ? "Stop these reminders" : "Nu mai doresc aceste mesaje"}</a></p></td></tr></table></td></tr></table></body></html>`,
  };
}
export async function processCartRecovery(env: CommerceEnv, id: string, now = new Date()) {
  const s = await recoverySettings(env.DB);
  if (env.APP_ENV !== "production" || !s.enabled || !s.legalAcknowledged) return;
  const emailSettings = await getEmailSettings(env.DB);
  if (!emailSettings.customerEmailsEnabled) return;
  const d = await env.DB.prepare("SELECT * FROM cart_recovery_deliveries WHERE id=?1")
    .bind(id)
    .first<{
      id: string;
      cart_id: string | null;
      stage: number;
      status: string;
      attempt: number;
      claimed_at: string | null;
      created_at: string;
      due_at: string;
      attempt_fingerprint: string | null;
      promotion_code_id: string | null;
    }>();
  if (!d || d.status !== "pending") return;
  const stop = async (reason: string, status = "skipped") =>
    env.DB.prepare(
      "UPDATE cart_recovery_deliveries SET status=?2,reason=?3,queued_until=NULL WHERE id=?1 AND status='pending'",
    )
      .bind(id, status, reason)
      .run();
  const c = d.cart_id
    ? await env.DB.prepare("SELECT * FROM carts WHERE id=?1").bind(d.cart_id).first<RecoveryCart>()
    : null;
  if (
    !c ||
    !["active", "abandoned"].includes(c.status) ||
    Date.parse(c.expires_at) <= now.getTime() ||
    !c.recovery_consent_at ||
    c.recovery_unsubscribed_at ||
    !c.checkout_started_at
  )
    return void (await stop("Coș expirat, convertit sau fără acord", "cancelled"));
  const draft = await recoveryDraft(env, c),
    email = draft.customer?.email?.trim().toLowerCase() ?? "";
  if (
    draft.recoveryConsent !== true ||
    (await recoveryEmailHash(email)) !== c.recovery_consent_email_hash
  )
    return void (await stop("Acordul nu corespunde adresei curente", "cancelled"));
  const suppressed = await env.DB.prepare(
    "SELECT (EXISTS(SELECT 1 FROM newsletter_subscribers WHERE email_normalized=?1 AND status IN('unsubscribed','bounced','complained')) OR EXISTS(SELECT 1 FROM cart_recovery_suppressions WHERE email_hash=?2 AND expires_at>?3) OR EXISTS(SELECT 1 FROM orders WHERE lower(trim(customer_email))=?1 AND placed_at>=?4)) blocked",
  )
    .bind(email, c.recovery_consent_email_hash, now.toISOString(), c.created_at)
    .first<{ blocked: number }>();
  if (suppressed?.blocked)
    return void (await stop("Opoziție, adresă suprimată sau comandă deja plasată", "cancelled"));
  if (!s.stages[d.stage - 1].enabled) return void (await stop("Etapă oprită din configurare"));
  const previous = await env.DB.prepare(
    "SELECT stage,status,sent_at FROM cart_recovery_deliveries WHERE cart_id=?1 AND stage<?2 ORDER BY stage DESC",
  )
    .bind(c.id, d.stage)
    .all<{ stage: number; status: string; sent_at: string | null }>();
  if (previous.results.some((p) => ["uncertain", "processing"].includes(p.status)))
    return void (await stop("Etapă precedentă de reconciliat", "cancelled"));
  let due = Math.max(
    Date.parse(d.due_at),
    Date.parse(c.updated_at) + RECOVERY_DELAYS[d.stage - 1] * 1000,
  );
  const last = previous.results.find((p) => p.sent_at);
  if (last?.sent_at)
    due = Math.max(due, Date.parse(last.sent_at) + (d.stage === 2 ? 23 : 48) * 3600_000);
  if (previous.results.some((p) => p.status === "pending"))
    due = Math.max(due, now.getTime() + 3600_000);
  if (due > now.getTime()) {
    await env.DB.prepare(
      "UPDATE cart_recovery_deliveries SET due_at=?2,queued_until=NULL WHERE id=?1 AND status='pending'",
    )
      .bind(id, new Date(due).toISOString())
      .run();
    await queueCartRecoveries(env, c.id);
    return;
  }
  const other = await env.DB.prepare(
    "SELECT id FROM carts WHERE recovery_consent_email_hash=?1 AND id<>?2 AND status IN('active','abandoned') AND recovery_consent_at IS NOT NULL AND recovery_unsubscribed_at IS NULL AND expires_at>?3 AND updated_at>?4 LIMIT 1",
  )
    .bind(c.recovery_consent_email_hash, c.id, now.toISOString(), c.updated_at)
    .first();
  if (other)
    return void (await stop("O selecție mai recentă a înlocuit această serie", "cancelled"));
  const frequency = await env.DB.prepare(
    "SELECT count(*) n FROM cart_recovery_deliveries d JOIN carts c ON c.id=d.cart_id WHERE c.recovery_consent_email_hash=?1 AND d.sent_at>?2",
  )
    .bind(c.recovery_consent_email_hash, new Date(now.getTime() - 7 * 86400_000).toISOString())
    .first<{ n: number }>();
  if ((frequency?.n ?? 0) >= 3)
    return void (await stop("Maximum trei mesaje pe adresă în șapte zile"));
  let selection: Awaited<ReturnType<typeof recoverySelection>>;
  try {
    selection = await recoverySelection(env, c);
  } catch {
    return void (await stop("Stoc sau preț neverificabil"));
  }
  await env.DB.prepare(
    "INSERT OR IGNORE INTO cart_abandonments(id,cart_id,abandoned_at,checkout_stage,value_bani,products_json) VALUES(?1,?2,?3,?4,?5,?6)",
  )
    .bind(
      crypto.randomUUID(),
      c.id,
      new Date(Date.parse(c.updated_at) + 3600_000).toISOString(),
      c.checkout_stage,
      selection.merchandise,
      JSON.stringify(selection.items.map((i) => ({ slug: i.productId, quantity: i.quantity }))),
    )
    .run();
  let benefit = "",
    incentive = 0;
  if (d.stage === 3) {
    if (!s.incentiveCostsVerified || !s.incentiveBani || selection.draft.promotionCode)
      return void (await stop("Stimulent oprit sau alt beneficiu deja ales"));
    const issued = d.promotion_code_id
      ? await env.DB.prepare(
          "SELECT p.value FROM promotions p JOIN promotion_codes pc ON pc.promotion_id=p.id WHERE pc.id=?1",
        )
          .bind(d.promotion_code_id)
          .first<{ value: number }>()
      : null;
    const benefitAmount = issued?.value ?? s.incentiveBani;
    const costs = await env.DB.prepare(
      "SELECT p.slug,v.cost_bani FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id IN(SELECT ci.variant_id FROM cart_items ci WHERE cart_id=?1)",
    )
      .bind(c.id)
      .all<{ slug: string; cost_bani: number | null }>();
    const cost =
      costs.results.length === selection.items.length &&
      costs.results.every((p) => p.cost_bani !== null)
        ? selection.items.reduce(
            (sum, i) =>
              sum + costs.results.find((p) => p.slug === i.productId)!.cost_bani! * i.quantity,
            0,
          )
        : null;
    if (!affordableRecoveryBenefit(selection.merchandise, cost, benefitAmount, s))
      return void (await stop("Marjă insuficientă sau costuri necunoscute"));
    const promotionId = "cart-recovery-" + id,
      codeId = promotionId,
      code = "REVINO-" + id.replaceAll("-", "").slice(0, 12).toUpperCase(),
      expires = c.expires_at;
    await env.DB.batch([
      env.DB.prepare(
        "INSERT OR IGNORE INTO promotions(id,name,promotion_type,value,status,ends_at,usage_limit,per_customer_limit) VALUES(?1,'Beneficiu Magic Cart','fixed',?2,'active',?3,1,1)",
      ).bind(promotionId, benefitAmount, expires),
      env.DB.prepare(
        "INSERT OR IGNORE INTO promotion_codes(id,promotion_id,code,usage_limit) VALUES(?1,?1,?2,1)",
      ).bind(codeId, code),
      env.DB.prepare(
        "INSERT OR IGNORE INTO cart_recovery_incentives(promotion_code_id,cart_id,email_hash,selection_hash,expires_at,merchandise_cost_bani,reserve_bani,minimum_margin_bani,minimum_margin_percent) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9)",
      ).bind(
        codeId,
        c.id,
        c.recovery_consent_email_hash,
        await digestHex("SHA-256", recoverySelectionKey(selection.items)),
        expires,
        cost!,
        s.costReserveBani,
        s.minimumMarginBani,
        s.minimumMarginPercent,
      ),
      env.DB.prepare(
        "UPDATE cart_recovery_deliveries SET promotion_code_id=?2,incentive_bani=?3 WHERE id=?1",
      ).bind(id, codeId, benefitAmount),
    ]);
    incentive = benefitAmount;
    benefit = `${new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" }).format(incentive / 100)} reducere cu codul ${code}. Valabil pentru această selecție până la ${new Intl.DateTimeFormat("ro-RO", { timeZone: "Europe/Bucharest" }).format(new Date(expires))}, fără cumul cu alte coduri.`;
  }
  if (draft.language === "en" && incentive) {
    const code = await env.DB.prepare(
      "SELECT code FROM promotion_codes WHERE id=(SELECT promotion_code_id FROM cart_recovery_deliveries WHERE id=?1)",
    )
      .bind(id)
      .first<{ code: string }>();
    benefit = `${new Intl.NumberFormat("en-GB", { style: "currency", currency: "RON" }).format(incentive / 100)} off with code ${code?.code}. Valid for this selection until ${new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Bucharest" }).format(new Date(c.expires_at))}. Cannot be combined with another code.`;
  }
  const usage = await env.DB.prepare(
    "SELECT SUM(CASE WHEN substr(sent_at,1,10)=?1 THEN 1 ELSE 0 END) day,COUNT(*) month FROM cart_recovery_deliveries WHERE sent_at IS NOT NULL AND substr(sent_at,1,7)=?2",
  )
    .bind(now.toISOString().slice(0, 10), now.toISOString().slice(0, 7))
    .first<{ day: number; month: number }>();
  if ((usage?.day ?? 0) >= s.dailyLimit || (usage?.month ?? 0) >= s.monthlyLimit) {
    await env.DB.prepare(
      "UPDATE cart_recovery_deliveries SET queued_until=NULL,due_at=?2 WHERE id=?1",
    )
      .bind(id, new Date(now.getTime() + 3600_000).toISOString())
      .run();
    return;
  }
  const claim = await env.DB.prepare(
    "UPDATE cart_recovery_deliveries SET status='processing',attempt=attempt+1,claimed_at=COALESCE(claimed_at,?2),cart_value_bani=?3 WHERE id=?1 AND status='pending' AND (SELECT count(*) FROM cart_recovery_deliveries WHERE status IN('processing','sent','bounced','complained') AND substr(COALESCE(sent_at,claimed_at),1,10)=substr(?2,1,10))<?4 AND (SELECT count(*) FROM cart_recovery_deliveries WHERE status IN('processing','sent','bounced','complained') AND substr(COALESCE(sent_at,claimed_at),1,7)=substr(?2,1,7))<?5",
  )
    .bind(id, now.toISOString(), selection.total, s.dailyLimit, s.monthlyLimit)
    .run();
  if (!claim.meta.changes) return;
  try {
    const expires = Date.parse(c.expires_at),
      resume = await recoveryToken(env, id, "resume", expires),
      unsub = await recoveryToken(env, id, "unsubscribe", expires),
      url = "https://cutiutamagica.eu";
    const current = await env.DB.prepare(
      "SELECT 1 ok FROM carts WHERE id=?1 AND status IN('active','abandoned') AND recovery_consent_at IS NOT NULL AND recovery_unsubscribed_at IS NULL AND draft_revision=?2 AND NOT EXISTS(SELECT 1 FROM orders WHERE lower(trim(customer_email))=?3 AND placed_at>=?4)",
    )
      .bind(c.id, c.draft_revision, email, c.created_at)
      .first();
    if (!current) {
      await env.DB.prepare(
        "UPDATE cart_recovery_deliveries SET status='pending',queued_until=NULL,due_at=?2,attempt=MAX(0,attempt-1) WHERE id=?1 AND status='processing'",
      )
        .bind(id, new Date(now.getTime() + 3600_000).toISOString())
        .run();
      return;
    }
    const mail = renderRecoveryEmail(
      d.stage,
      s,
      selection,
      `${url}${draft.language === "en" ? "/en/cart" : "/cos"}#recuperare=${resume}`,
      `${url}/api/v1/cart/recovery/unsubscribe?token=${unsub}`,
      benefit,
      draft.language === "en",
    );
    const fingerprint = await digestHex(
      "SHA-256",
      JSON.stringify({ mail, to: email, senderName: emailSettings.senderName }),
    );
    if (d.attempt_fingerprint && d.attempt_fingerprint !== fingerprint) {
      await env.DB.prepare(
        "UPDATE cart_recovery_deliveries SET status='failed',reason='Conținut modificat după prima încercare; verifică furnizorul înainte de retrimitere.' WHERE id=?1 AND status='processing'",
      )
        .bind(id)
        .run();
      return;
    }
    await env.DB.prepare(
      "UPDATE cart_recovery_deliveries SET attempt_fingerprint=COALESCE(attempt_fingerprint,?2) WHERE id=?1",
    )
      .bind(id, fingerprint)
      .run();
    await sendEmail(env, {
      to: email,
      ...mail,
      channel: "default",
      customerCorrespondence: true,
      resendOnly: true,
      unsubscribeUrl: `${url}/api/v1/cart/recovery/unsubscribe?token=${unsub}`,
      idempotencyKey: "cart-recovery/" + id,
      entityType: "cart_recovery",
      entityId: id,
    });
    const op = await env.DB.prepare(
      "SELECT external_id FROM provider_operations WHERE provider='resend' AND idempotency_key=?1 AND status='succeeded' ORDER BY created_at DESC LIMIT 1",
    )
      .bind("cart-recovery/" + id)
      .first<{ external_id: string }>();
    const a = await env.DB.prepare("SELECT id FROM cart_abandonments WHERE cart_id=?1")
      .bind(c.id)
      .first<{ id: string }>();
    await env.DB.prepare(
      "UPDATE cart_recovery_deliveries SET status='sent',sent_at=?2,provider_id=?3,incentive_bani=?4,abandonment_id=?5,reason=NULL WHERE id=?1 AND status='processing'",
    )
      .bind(id, now.toISOString(), op?.external_id ?? null, incentive, a?.id ?? null)
      .run();
  } catch (error) {
    const uncertain =
      error instanceof EmailDeliveryUncertainError ||
      d.attempt >= 2 ||
      (d.claimed_at && now.getTime() - Date.parse(d.claimed_at) > 23 * 3600_000);
    await env.DB.prepare(
      "UPDATE cart_recovery_deliveries SET status=?2,reason=?3,queued_until=NULL,due_at=?4 WHERE id=?1",
    )
      .bind(
        id,
        uncertain ? "uncertain" : "pending",
        uncertain
          ? "Trimitere de reconciliat în furnizor"
          : "Trimitere amânată; verifică furnizorul și cotele",
        new Date(now.getTime() + 3600_000).toISOString(),
      )
      .run();
  }
}
export async function attributeCartRecovery(env: CommerceEnv, cartId: string, orderId: string) {
  await env.DB.prepare(
    "UPDATE cart_recovery_deliveries SET converted_order_id=?2 WHERE cart_id IN(SELECT COALESCE(recovery_source_id,id) FROM carts WHERE id=?1) AND clicked_at IS NOT NULL AND sent_at IS NOT NULL",
  )
    .bind(cartId, orderId)
    .run();
  await env.DB.prepare(
    "UPDATE carts SET status='converted',converted_order_id=?2,checkout_ciphertext=NULL,checkout_iv=NULL,has_email=0 WHERE id IN(SELECT recovery_source_id FROM carts WHERE id=?1)",
  )
    .bind(cartId, orderId)
    .run();
}
