import { z } from "zod";
import { cartVisitSchema } from "@/lib/cart-session-contracts";
import { checkoutSettingsSchema } from "@/lib/checkout-settings";
import { RECOVERY_DELAYS } from "@/lib/cart-recovery-contracts";
import { activity, readSetting } from "./growth-settings";
import { getEmailSettings } from "./email-center";
import { resendStoreLimits, resendStoreUsage } from "./email-monitoring";
import {
  recoveryDraft,
  recoveryLines,
  recoveryEmailHash,
  type RecoveryCart,
} from "./cart-recovery";
import { checkoutSubtotal, checkoutFragranceTotal } from "../db/order.repository";
import type { CommerceEnv } from "../integrations/provider-runtime";

export const cartFilters = z.enum([
  "all",
  "open",
  "checkout",
  "abandoned",
  "converted",
  "archive",
  "consent",
  "attention",
]);
type CartFilter = z.infer<typeof cartFilters>;
const visit = cartVisitSchema.and(z.object({ at: z.string().datetime() }).passthrough());
type Item = { name: string; quantity: number };
type Summary = {
  id: string;
  stage: string;
  state: string;
  created: string | null;
  updated: string;
  started: string | null;
  abandoned: string | null;
  expires: string | null;
  revision: number | null;
  account: number;
  hasEmail: number;
  consent: string | null;
  withdrawn: string | null;
  value: number | null;
  lines: string;
  sample: string | null;
  messages: number;
  attention: number;
  resumed: number;
};
const pageSize = 12;
export async function listCarts(db: D1Database, since: string, filter: CartFilter, page: number) {
  const now = new Date().toISOString();
  // An expired cart can leave an anonymous abandonment until cleanup. Never read an expired draft.
  const source = `SELECT c.id,c.checkout_stage stage,CASE WHEN c.status='converted' THEN 'converted'
 WHEN a.id IS NOT NULL AND c.updated_at<=a.abandoned_at THEN 'abandoned'
 WHEN c.checkout_started_at IS NOT NULL THEN 'checkout' ELSE 'open' END state,
 c.created_at created,c.updated_at updated,c.checkout_started_at started,a.abandoned_at abandoned,c.expires_at expires,c.draft_revision revision,
 c.account_id IS NOT NULL account,c.has_email hasEmail,c.recovery_consent_at consent,c.recovery_unsubscribed_at withdrawn,a.value_bani value,
 (SELECT json_group_array(json_object('name',p.name,'quantity',ci.quantity)) FROM cart_items ci JOIN product_variants pv ON pv.id=ci.variant_id JOIN products p ON p.id=pv.product_id WHERE ci.cart_id=c.id) lines,
 c.visit_summary_json sample,(SELECT count(*) FROM cart_recovery_deliveries d WHERE d.cart_id=c.id AND d.sent_at IS NOT NULL) messages,
 EXISTS(SELECT 1 FROM cart_recovery_deliveries d WHERE d.cart_id=c.id AND d.status IN ('failed','uncertain','bounced','complained')) attention,
 c.recovery_source_id IS NOT NULL resumed
 FROM carts c LEFT JOIN cart_abandonments a ON a.cart_id=c.id
 WHERE c.channel_id='channel_website' AND c.status IN ('active','abandoned','converted') AND c.expires_at>?2
 AND (c.updated_at>=?1 OR a.abandoned_at>=?1) AND (a.id IS NOT NULL OR EXISTS(SELECT 1 FROM cart_items WHERE cart_id=c.id))
 UNION ALL SELECT a.id,a.checkout_stage,'archive',NULL,a.abandoned_at,NULL,a.abandoned_at,NULL,NULL,0,0,NULL,NULL,a.value_bani,
 (SELECT json_group_array(json_object('name',coalesce(p.name,'Model arhivat'),'quantity',json_extract(j.value,'$.quantity'))) FROM json_each(a.products_json) j LEFT JOIN products p ON p.slug=json_extract(j.value,'$.slug')),NULL,
 (SELECT count(*) FROM cart_recovery_deliveries d WHERE d.abandonment_id=a.id AND d.sent_at IS NOT NULL),0,0
 FROM cart_abandonments a LEFT JOIN carts c ON c.id=a.cart_id WHERE a.abandoned_at>=?1 AND (c.id IS NULL OR c.expires_at<=?2 OR c.status='expired')`;
  const where = `FROM (${source}) WHERE (?3='all' OR state=?3 OR (?3='consent' AND consent IS NOT NULL AND withdrawn IS NULL AND state!='converted') OR (?3='attention' AND attention=1))`;
  const [count, rows] = await db.batch([
    db.prepare("SELECT count(*) n " + where).bind(since, now, filter),
    db
      .prepare("SELECT * " + where + " ORDER BY updated DESC,id LIMIT ?4 OFFSET ?5")
      .bind(since, now, filter, pageSize, (page - 1) * pageSize),
  ]);
  return {
    count: (count.results[0] as { n: number }).n,
    pageSize,
    rows: (rows.results as Summary[]).map(({ lines, sample, ...r }) => {
      const parsed = sample && visit.safeParse(JSON.parse(sample));
      return {
        ...r,
        items: JSON.parse(lines) as Item[],
        visit:
          parsed && parsed.success
            ? {
                views: parsed.data.views,
                productViews: parsed.data.productViews,
                adds: parsed.data.adds,
                plays: parsed.data.plays,
                seconds: parsed.data.seconds,
                at: parsed.data.at,
              }
            : null,
      };
    }),
  };
}
async function liveCart(db: D1Database, id: string) {
  return db
    .prepare(
      "SELECT * FROM carts WHERE id=?1 AND channel_id='channel_website' AND status IN ('active','abandoned','converted') AND expires_at>?2",
    )
    .bind(id, new Date().toISOString())
    .first<
      RecoveryCart & { converted_order_id: string | null; recovery_consent_version: string | null }
    >();
}
export async function inspectContact(
  env: CommerceEnv,
  id: string,
  actor: string,
  revision: number,
) {
  const cart = await liveCart(env.DB, id);
  if (!cart || cart.status === "converted" || cart.draft_revision !== revision) return null;
  const draft = await recoveryDraft(env, cart);
  const customer = draft.customer;
  // Only first-party checkout fields. No shipping recipient, address, notes, artwork or payment identifiers.
  const direct = draft.gift?.enabled && draft.gift.directDelivery;
  const contact = {
    name: direct ? null : customer?.name?.trim() || null,
    phone: direct ? null : customer?.phone?.trim() || null,
    email: customer?.email?.trim() || null,
  };
  if (!contact.name && !contact.phone && !contact.email) return null;
  await activity(env.DB, actor, "cart_recovery.contact.viewed", id).run();
  return contact;
}
export async function cartDetails(env: CommerceEnv, id: string, archive: boolean) {
  const c = archive ? null : await liveCart(env.DB, id);
  if (!archive && !c) return null;
  const observation = await env.DB.prepare(
    `SELECT checkout_stage stage,abandoned_at at,value_bani value,
 (SELECT json_group_array(json_object('name',coalesce(p.name,'Model arhivat'),'quantity',json_extract(j.value,'$.quantity'))) FROM json_each(a.products_json) j LEFT JOIN products p ON p.slug=json_extract(j.value,'$.slug')) items
 FROM cart_abandonments a WHERE ${archive ? "a.id" : "a.cart_id"}=?1`,
  )
    .bind(id)
    .first<{ stage: string; at: string; value: number | null; items: string }>();
  if (archive && !observation) return null;
  const history = await env.DB.prepare(
    `SELECT stage,status,attempt,due_at due,sent_at sent,delivered_at delivered,clicked_at clicked,reason,incentive_bani incentive,converted_order_id IS NOT NULL attributed FROM cart_recovery_deliveries WHERE ${archive ? "abandonment_id" : "cart_id"}=?1 ORDER BY stage`,
  )
    .bind(id)
    .all<{
      stage: number;
      status: string;
      attempt: number;
      due: string;
      sent: string | null;
      delivered: string | null;
      clicked: string | null;
      reason: string | null;
      incentive: number;
      attributed: number;
    }>();
  const common = {
    observation: observation && { ...observation, items: JSON.parse(observation.items) as Item[] },
    history: history.results,
  };
  if (!c || c.status === "converted") return { ...common, progress: null };
  const items = await recoveryLines(env.DB, id);
  let estimate: number | null = null;
  if (items.length)
    try {
      estimate =
        (await checkoutSubtotal(env.DB, items)) + (await checkoutFragranceTotal(env.DB, items));
    } catch {
      /* Unavailable selection. */
    }
  const draft = await recoveryDraft(env, c).catch(() => null);
  const email = draft?.customer?.email?.trim().toLowerCase();
  let blocked: string | null = null;
  if (c.recovery_unsubscribed_at) blocked = "Acord retras";
  else if (!draft) blocked = "Progres indisponibil";
  else if (!c.recovery_consent_at || !draft.recoveryConsent)
    blocked = "Fără acord separat pentru recuperare";
  else if (!email || (await recoveryEmailHash(email)) !== c.recovery_consent_email_hash)
    blocked = "Adresa nu corespunde acordului";
  else {
    const check = await env.DB.prepare(
      `SELECT CASE
 WHEN EXISTS(SELECT 1 FROM cart_recovery_suppressions WHERE email_hash=?1 AND expires_at>?3) OR EXISTS(SELECT 1 FROM newsletter_subscribers WHERE email_normalized=?2 AND status IN ('bounced','complained','unsubscribed')) THEN 'Adresă exclusă de la trimitere'
 WHEN EXISTS(SELECT 1 FROM orders WHERE lower(trim(customer_email))=?2 AND placed_at>=?4) THEN 'Comandă deja plasată'
 WHEN EXISTS(SELECT 1 FROM carts WHERE recovery_consent_email_hash=?1 AND id<>?5 AND status IN('active','abandoned') AND recovery_consent_at IS NOT NULL AND recovery_unsubscribed_at IS NULL AND expires_at>?3 AND updated_at>?6) THEN 'Există un coș mai recent'
 END reason`,
    )
      .bind(
        c.recovery_consent_email_hash,
        email,
        new Date().toISOString(),
        c.created_at,
        id,
        c.updated_at,
      )
      .first<{ reason: string | null }>();
    blocked = check?.reason ?? null;
  }
  const direct = !!(draft?.gift?.enabled && draft.gift.directDelivery);
  return {
    ...common,
    progress: {
      revision: c.draft_revision,
      estimate,
      blocked,
      consentVersion: c.recovery_consent_version,
      hasContact: !!(
        email ||
        (!direct && (draft?.customer?.phone?.trim() || draft?.customer?.name?.trim()))
      ),
      gift: !!draft?.gift?.enabled,
      direct,
      language: draft?.language ?? null,
      payment: draft?.paymentMethod ?? null,
      shipping: draft?.shippingOption ?? null,
      locker: !!draft?.easyboxLocker,
      code: !!draft?.promotionCode,
      fragrance: items.reduce((n, i) => n + (i.fragranceUnits?.length ?? 0), 0),
      extras: items.reduce(
        (n, i) => n + (i.extras ?? []).reduce((a, e) => a + e.units.length, 0),
        0,
      ),
    },
  };
}
export async function recoveryConfiguration(env: CommerceEnv) {
  const [checkout, email, usage, limits] = await Promise.all([
    readSetting(env.DB, "commerce.checkout", checkoutSettingsSchema),
    getEmailSettings(env.DB),
    env.DB.prepare(
      "SELECT count(CASE WHEN substr(sent_at,1,10)=date('now') THEN 1 END) day,count(*) month FROM cart_recovery_deliveries WHERE substr(sent_at,1,7)=strftime('%Y-%m','now')",
    ).first<{ day: number; month: number }>(),
    resendStoreUsage(env.DB),
  ]);
  return {
    customerEmails: email.customerEmailsEnabled,
    sender: email.defaultFromEmail,
    replyTo: email.replyToEmail,
    retention: checkout.cartRetentionHours,
    abandon: checkout.cartAbandonAfterHours,
    delays: RECOVERY_DELAYS.map((s) => s / 3600),
    usage: usage!,
    globalLimits: resendStoreLimits,
    globalUsage: { daily: limits.daily, monthly: limits.monthly },
    encryption: !!env.INTEGRATION_ENCRYPTION_KEY,
    queue: !!env.COMMERCE_EVENTS,
  };
}
