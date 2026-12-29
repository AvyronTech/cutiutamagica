import { personalizationReference } from "@/lib/personalization";
import { getEmailSettings } from "./email-center";
import { customerMessage } from "./customer-message";
import { sendEmail } from "../integrations/resend";
import type { CommerceEnv } from "../integrations/provider-runtime";

import { serviceStages } from "./email-monitoring";
type Stage = keyof typeof serviceStages;

// Look up current eligibility after retries. No email, artwork or customer text in the queue.
export async function sendServiceEmail(env: CommerceEnv, id: string, stage: Stage) {
  if (!(await getEmailSettings(env.DB)).customerEmailsEnabled) return "skipped" as const;
  const sql = {
    "customer.atelier": `SELECT o.customer_email email, o.order_number,
        CASE WHEN EXISTS(SELECT 1 FROM order_tags WHERE order_id=o.id AND tag='gift_direct_en') THEN 'en' ELSE 'ro' END lang
      FROM orders o WHERE o.id=?1 AND o.channel_id='channel_website'
        AND o.order_status NOT IN ('cancelled','draft') AND o.fulfillment_status NOT IN ('shipped','delivered','returned')
        AND (o.payment_method_requested='cash_on_delivery' OR (o.payment_method_requested='card' AND o.payment_status='paid' AND o.paid_bani=o.total_bani))
        AND NOT EXISTS(SELECT 1 FROM order_tags WHERE order_id=o.id AND tag IN ('customer_email_suppressed','delivery_refused','studio_payment_unconfirmed'))
        AND NOT EXISTS(SELECT 1 FROM shipments WHERE order_id=o.id AND status IN ('picked_up','in_transit','delivered','returned'))
        AND NOT EXISTS(SELECT 1 FROM return_requests WHERE order_id=o.id AND status NOT IN ('cancelled','rejected'))
        AND EXISTS(SELECT 1 FROM order_items i JOIN product_serials s ON s.order_item_id=i.id
          WHERE i.order_id=o.id AND i.studio_configuration_id IS NOT NULL
            AND (SELECT stage FROM studio_operations WHERE serial_id=s.id ORDER BY id DESC LIMIT 1) IN ('graphics','print','assembly'))`,
    "customer.welcome": "SELECT email FROM review_accounts WHERE id=?1 AND status='active'",
    "customer.corporate":
      "SELECT json_extract(details_json,'$.email') email,json_extract(details_json,'$.lang') lang,json_extract(details_json,'$.quantity') quantity FROM corporate_requests WHERE id=?1 AND status IN ('requested','review') AND order_id IS NULL",
    "customer.personalization":
      "SELECT email FROM personalization_requests WHERE id=?1 AND status='received'",
    "customer.production":
      "SELECT email FROM personalization_requests WHERE id=?1 AND status='in_production'",
  }[stage];
  const row = await env.DB.prepare(
    `SELECT * FROM (${sql}) r WHERE NOT EXISTS(SELECT 1 FROM newsletter_subscribers WHERE email_normalized=lower(trim(r.email)) AND status IN ('bounced','complained'))`,
  )
    .bind(id)
    .first<{ email: string; lang?: string; quantity?: number; order_number?: string }>();
  if (!row?.email?.trim()) return "skipped" as const;
  const en = row.lang === "en";
  const ref = row.order_number ?? personalizationReference(id);
  const copy = {
    "customer.atelier": en
      ? {
          title: "Work on your personalised order has started",
          intro: `Our workshop has started preparing the personalised items in order ${ref}.`,
          heading: "What happens next",
          detail:
            "We will check the finished items before packing. You will receive a separate email once the carrier collects your parcel.",
        }
      : {
          title: "Am început personalizarea",
          intro: `Lucrăm în atelier la personalizarea comenzii ${ref}, conform configurației pe care ai ales-o.`,
          heading: "Ce urmează",
          detail:
            "Verificăm fiecare cutiuță înainte de ambalare. Îți scriem din nou când curierul confirmă preluarea coletului.",
        },
    "customer.welcome": {
      title: "Bine ai venit la Cutiuța Magică!",
      intro:
        "Contul tău este activ. Te poți conecta cu adresa de e-mail pe care ai folosit-o la înregistrare.",
      heading: "În contul tău",
      detail:
        "Poți urmări comenzile, verifica beneficiile Magic Rewards și actualiza datele de contact. Dacă nu ai creat acest cont, scrie-ne pentru verificare.",
    },
    "customer.corporate": en
      ? {
          title: "We received your corporate gift request",
          intro: `Request ${ref} · Music boxes requested: ${row.quantity}`,
          heading: "What happens next",
          detail:
            "We will check availability, personalisation and delivery timing before confirming the details with you. This is a request for a quote. No payment is due now.",
        }
      : {
          title: "Am primit cererea pentru cadouri corporate",
          intro: `Cererea ${ref} · Număr de cutiuțe solicitate: ${row.quantity}`,
          heading: "Ce urmează",
          detail:
            "Verificăm disponibilitatea, opțiunile de personalizare și termenul de livrare. Revenim pentru a stabili detaliile ofertei. În această etapă ai solicitat o ofertă și nu ai nimic de plată.",
        },
    "customer.personalization": {
      title: "Am primit cererea de personalizare",
      intro: `Cererea ${ref} a ajuns la atelier. Verificăm modelul, melodia și imaginea trimisă înainte de a începe lucrul.`,
      heading: "Pașii următori",
      detail:
        "Te contactăm pentru confirmarea detaliilor. Dacă vrei să corectezi ceva, răspunde la acest mesaj cu numărul cererii.",
    },
    "customer.production": {
      title: "Am început lucrul la cutiuța ta",
      intro: `Cererea ${ref} a intrat în producție. Pregătim cutiuța conform detaliilor aprobate.`,
      heading: "Înainte de expediere",
      detail:
        "Cutiuța este încă în atelier. Dacă trebuie să actualizezi datele de livrare, răspunde cât mai curând la acest e-mail.",
    },
  }[stage];
  const site = env.PUBLIC_SITE_URL;
  await sendEmail(env, {
    to: row.email.trim(),
    subject: stage === "customer.welcome" ? copy.title : copy.title + " · " + ref,
    channel: "orders",
    customerCorrespondence: true,
    ...customerMessage(
      copy.title,
      [
        { lines: [copy.intro] },
        {
          heading: copy.heading,
          lines: [copy.detail],
          links:
            stage === "customer.welcome"
              ? [{ label: "Deschide contul meu", href: new URL("/cont", site).href }]
              : [],
        },
      ],
      site,
      en,
    ),
    entityType: stage.slice(9),
    entityId: id,
    idempotencyKey: stage + "/" + id,
  });
  return "sent" as const;
}
