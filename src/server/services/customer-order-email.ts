import { smartShipTrackingUrl } from "../integrations/smartship";
import { SAMEDAY_TRACKING_URL } from "@/lib/sameday-eawb";
import { productPath } from "@/lib/product-url";
import { bucharestDay, formatMagicExpressDay, magicExpressDeliveryDay } from "@/lib/magic-express";
import { PHONE_DISPLAY, PHONE_TEL } from "@/lib/whatsapp";
import { escapeEmailHtml } from "./email-center";

export const STORE_CONTACT = "contact@cutiutamagica.eu";

export async function customerOrderSnapshot(db: D1Database, orderId: string) {
  return db
    .prepare(
      `SELECT o.order_number,o.customer_name,o.customer_email,o.currency,o.total_bani,
      o.subtotal_bani,o.discount_bani,o.shipping_bani,o.payment_method_requested,o.shipping_option_requested,
      o.fulfillment_status,q.locker_name,q.courier_name,q.delivery_estimate,
      COALESCE((SELECT MIN(created_at) FROM order_events WHERE order_id=o.id AND event_type='payment.captured'),o.created_at) AS accepted_at,
      (SELECT MAX(s.delivered_at) FROM shipments s WHERE s.order_id=o.id
        AND s.status='delivered') AS delivered_at,
      (SELECT tracking_url FROM shipments WHERE order_id=o.id AND (provider='smartship' OR (provider='sameday_eawb' AND EXISTS(SELECT 1 FROM shipment_events e WHERE e.shipment_id=shipments.id AND e.status='sameday_pickup_verified')))
       AND status IN ('picked_up','in_transit') AND tracking_url IS NOT NULL ORDER BY updated_at DESC,id LIMIT 1) AS tracking_url,
      EXISTS(SELECT 1 FROM order_tags WHERE order_id=o.id AND tag='shipping_quote_required') AS shipping_pending,
      EXISTS(SELECT 1 FROM shipments WHERE order_id=o.id AND (provider='smartship' OR (provider='sameday_eawb' AND EXISTS(SELECT 1 FROM shipment_events e WHERE e.shipment_id=shipments.id AND e.status='sameday_pickup_verified')))
        AND status IN ('picked_up','in_transit') AND shipped_at IS NOT NULL AND tracking_checked_at IS NOT NULL) AS in_transit,
      EXISTS(SELECT 1 FROM shipments WHERE order_id=o.id AND (provider='smartship' OR (provider='sameday_eawb' AND EXISTS(SELECT 1 FROM shipment_events e WHERE e.shipment_id=shipments.id AND e.status='sameday_delivery_verified')))
        AND status='delivered' AND delivered_at IS NOT NULL AND tracking_checked_at IS NOT NULL) AS arrived,
      EXISTS(SELECT 1 FROM shipments WHERE order_id=o.id AND (status NOT IN ('delivered','cancelled') OR (status='delivered' AND delivered_at IS NULL))) AS outstanding,
      EXISTS(SELECT 1 FROM shipments WHERE order_id=o.id AND status='returned') AS returned,
      EXISTS(SELECT 1 FROM return_requests WHERE order_id=o.id AND status NOT IN ('cancelled','rejected')) AS return_requested,
      EXISTS(SELECT 1 FROM order_tags WHERE order_id=o.id AND tag='review_email_declined') AS declined,
      EXISTS(SELECT 1 FROM newsletter_subscribers WHERE email_normalized=lower(trim(o.customer_email))
        AND status IN ('unsubscribed','bounced','complained')) AS suppressed,
      EXISTS(SELECT 1 FROM review_accounts WHERE email=o.customer_email COLLATE NOCASE AND status='active') AS has_account
    FROM orders o LEFT JOIN shipping_quotes q ON q.id=o.shipping_quote_id
    WHERE o.id=?1 AND o.channel_id='channel_website' AND o.order_status!='cancelled'
      AND NOT EXISTS(SELECT 1 FROM order_tags WHERE order_id=o.id AND tag IN ('customer_email_suppressed','delivery_refused'))
      AND o.customer_email IS NOT NULL AND (o.payment_method_requested!='card' OR
      (o.payment_status='paid' AND o.paid_bani=o.total_bani))`,
    )
    .bind(orderId)
    .first<{
      order_number: string;
      customer_name: string;
      customer_email: string;
      currency: string;
      total_bani: number;
      subtotal_bani: number;
      discount_bani: number;
      shipping_bani: number;
      payment_method_requested: string;
      shipping_option_requested: string;
      fulfillment_status: string;
      locker_name: string | null;
      courier_name: string | null;
      delivery_estimate: string | null;
      accepted_at: string;
      delivered_at: string | null;
      tracking_url: string | null;
      shipping_pending: number;
      in_transit: number;
      arrived: number;
      outstanding: number;
      returned: number;
      return_requested: number;
      declined: number;
      suppressed: number;
      has_account: number;
    }>();
}

export async function customerOrderItems(db: D1Database, orderId: string) {
  const { results } = await db
    .prepare(
      `SELECT oi.item_type,oi.service_offering_id,oi.studio_configuration_id,
      json_extract(oi.personalization_json,'$.returns.benefit') AS workshop_benefit,oi.product_name,oi.variant_name,oi.melody_name,oi.quantity,oi.line_total_bani,
     CASE WHEN p.status='active' AND p.published_at IS NOT NULL AND p.product_type='music_box'
       THEN p.slug END AS slug FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id
     WHERE oi.order_id=?1 ORDER BY oi.created_at,oi.id`,
    )
    .bind(orderId)
    .all<{
      product_name: string;
      variant_name: string | null;
      workshop_benefit?: string | null;
      item_type?: string;
      service_offering_id: string | null;
      studio_configuration_id: string | null;
      melody_name: string | null;
      quantity: number;
      line_total_bani: number;
      slug: string | null;
    }>();
  return results;
}

type CustomerOrder = NonNullable<Awaited<ReturnType<typeof customerOrderSnapshot>>>;
type Items = Awaited<ReturnType<typeof customerOrderItems>>;
type Section = {
  heading?: string;
  lines?: string[];
  links?: Array<{ label: string; href: string }>;
};

function deliveryEstimate(value: string | null) {
  const match = /^(\d{4}-\d{2}-\d{2})(?:T.*)?$/.exec(value ?? "");
  if (!match) return null;
  const date = new Date(match[1] + "T12:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== match[1]) return null;
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest" }).format(
    new Date(),
  );
  if (match[1] < today) return null;
  return formatMagicExpressDay(match[1], "ro");
}

export function customerOrderContent(
  kind: "order_confirmation" | "order_shipped" | "order_review",
  order: CustomerOrder,
  items: Items,
  intro: string,
  site: string,
  gift?: { url: string | null } | null,
  trackingUrl?: string | null,
) {
  const sections: Section[] = [{ lines: intro.split(/\n\s*\n/) }];
  const money = (bani: number) =>
    new Intl.NumberFormat("ro-RO", { style: "currency", currency: order.currency }).format(
      bani / 100,
    );
  const estimate = deliveryEstimate(order.delivery_estimate);
  if (kind === "order_confirmation") {
    const products = items.filter((item) => item.item_type !== "service");
    const reference = new Date(order.accepted_at);
    const standardEstimate =
      !order.shipping_pending &&
      order.shipping_option_requested === "home_delivery" &&
      products.length > 0 &&
      products.every((item) => item.slug && !item.studio_configuration_id) &&
      Number.isFinite(reference.getTime())
        ? deliveryEstimate(
            magicExpressDeliveryDay(
              bucharestDay(reference),
              items.some((item) => item.service_offering_id === "extra-priority")
                ? 1
                : products.some((item) => item.slug === "kitten")
                  ? 4
                  : 2,
            ),
          )
        : null;
    sections.push({
      heading: "În comanda ta",
      lines: items.map((item) =>
        [
          `${item.quantity} × ${item.product_name}`,
          item.variant_name && item.variant_name !== "Standard" ? item.variant_name : "",
          item.melody_name &&
          !item.product_name
            .toLocaleLowerCase("ro")
            .includes(item.melody_name.toLocaleLowerCase("ro"))
            ? `Melodie: ${item.melody_name}`
            : "",
          money(item.line_total_bani),
        ]
          .filter(Boolean)
          .join(" · "),
      ),
    });
    const delivery =
      order.shipping_option_requested === "easybox"
        ? `La easybox${order.locker_name ? " · " + order.locker_name : ""}`
        : order.shipping_option_requested === "manual_confirmation"
          ? "Prin confirmare cu echipa"
          : "Prin curier, la adresă";
    const payment: Record<string, string> = {
      card: "Card · plată confirmată",
      cash_on_delivery: "Ramburs",
      bank_transfer: "Transfer bancar",
    };
    sections.push({
      heading: "Plată și livrare",
      lines: [
        `Produse · ${money(order.subtotal_bani)}`,
        ...(order.discount_bani ? [`Reducere · −${money(order.discount_bani)}`] : []),
        order.shipping_pending
          ? "Transport · costul urmează să fie confirmat"
          : `Transport · ${money(order.shipping_bani)}`,
        `${order.shipping_pending ? "Total înainte de confirmarea transportului" : "Total comandă"} · ${money(order.total_bani)}`,
        payment[order.payment_method_requested] ?? "Plată conform comenzii",
        delivery,
        ...(order.courier_name ? [`Curier · ${order.courier_name}`] : []),
        estimate
          ? `Livrare estimată · ${estimate}`
          : standardEstimate
            ? `Livrare estimată de magazin · ${standardEstimate}. Curierul confirmă termenul.`
            : "Termenul estimat va fi disponibil după confirmarea curierului.",
      ],
    });
  }
  if (kind === "order_shipped") {
    const tracking =
      order.tracking_url === SAMEDAY_TRACKING_URL
        ? SAMEDAY_TRACKING_URL
        : smartShipTrackingUrl(order.tracking_url);
    sections.push({
      heading: "Detalii de livrare",
      lines: [
        ...(order.courier_name ? [`Curier · ${order.courier_name}`] : []),
        ...(order.locker_name ? [`Punct de ridicare · ${order.locker_name}`] : []),
        ...(estimate ? [`Livrare estimată · ${estimate}`] : []),
      ],
      ...(tracking ? { links: [{ label: "Urmărește coletul la curier", href: tracking }] } : {}),
    });
  }
  if (kind === "order_review") {
    const links = Array.from(
      new Map(
        items
          .filter((i) => i.slug)
          .map((i) => [
            i.slug,
            { label: i.product_name, href: new URL(productPath(i.slug!) + "#recenzii", site).href },
          ]),
      ).values(),
    );
    if (items.some((item) => item.studio_configuration_id))
      links.push({
        label: "Cutiuța personalizată din atelier",
        href: new URL("/personalizeaza", site).href,
      });
    if (links.length)
      sections.push({
        heading:
          links.length === 1
            ? "Lasă o părere despre cutiuța ta"
            : "Alege cutiuța despre care vrei să ne scrii",
        links,
      });
    sections.push(
      order.has_account
        ? {
            lines: ["Găsești istoricul comenzilor și beneficiile Magic Rewards în contul tău."],
            links: [{ label: "Deschide contul meu", href: new URL("/cont", site).href }],
          }
        : {
            lines: [
              "Dacă vrei să păstrezi comenzile și beneficiile Magic Rewards la îndemână pentru data viitoare, îți poți crea un cont cu adresa folosită la comandă.",
            ],
            links: [
              {
                label: "Creează-ți contul Cutiuța Magică",
                href: new URL("/auth?role=client", site).href,
              },
            ],
          },
    );
  }
  if (kind === "order_confirmation" && gift)
    sections.push({
      heading: "O comandă de dăruit",
      lines: [
        "Pregătim cutiuțele fără etichete comerciale cu preț. Factura îți va fi trimisă separat, după emitere.",
      ],
      ...(gift.url ? { links: [{ label: "Deschide dedicația și codul QR", href: gift.url }] } : {}),
    });
  if (trackingUrl && kind !== "order_review")
    sections.push({
      heading: "Comanda ta, la îndemână",
      links: [{ label: "Urmărește comanda fără cont", href: trackingUrl }],
      lines: ["Link personal. Păstrează-l doar pentru tine."],
    });
  const home = new URL("/", site).href;
  const footer = "Cu drag,\nEchipa Cutiuța Magică";
  const help = "Ne poți răspunde direct la acest e-mail.";
  const text = [
    ...sections.map((s) =>
      [s.heading, ...(s.lines ?? []), ...(s.links ?? []).map((l) => l.label + " — " + l.href)]
        .filter(Boolean)
        .join("\n"),
    ),
    footer,
    help,
    STORE_CONTACT + " · " + PHONE_DISPLAY + "\n" + home,
  ].join("\n\n");
  const e = escapeEmailHtml;
  const html = `<div lang="ro" style="max-width:580px;margin:auto;font:16px/1.55 Arial,sans-serif;color:#35291f"><div style="background:#35271f;color:#fff4dc;padding:18px 22px"><b>Cutiuța Magică</b><br><span style="font-size:13px">Comanda ${e(order.order_number)}</span></div><div style="padding:8px 22px 18px">${sections
    .map(
      (s) =>
        (s.heading
          ? `<h2 style="font-size:18px;color:#664527;margin:20px 0 6px">${e(s.heading)}</h2>`
          : "") +
        (s.lines ?? [])
          .map((line) => `<p style="margin:8px 0">${e(line).replaceAll("\n", "<br>")}</p>`)
          .join("") +
        (s.links ?? [])
          .map((l) => `<p><a style="color:#71451e" href="${e(l.href)}">${e(l.label)}</a></p>`)
          .join(""),
    )
    .join("")}
    <p style="margin-top:24px">${e(footer).replace("\n", "<br>")}</p><div style="border-top:1px solid #d8c6b3;padding-top:12px;font-size:14px">${help}<br><a href="mailto:${STORE_CONTACT}">${STORE_CONTACT}</a> · <a href="tel:${PHONE_TEL}">${PHONE_DISPLAY}</a><br><a href="${e(home)}">cutiutamagica.eu</a></div></div></div>`;
  return { text, html };
}
