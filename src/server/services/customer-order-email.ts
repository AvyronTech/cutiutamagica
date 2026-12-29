import { smartShipTrackingUrl } from "../integrations/smartship";
import { SAMEDAY_TRACKING_URL } from "@/lib/sameday-eawb";
import { productPath } from "@/lib/product-url";
import { formatMagicExpressDay } from "@/lib/magic-express";
import { customerMessage, type Section } from "./customer-message";
export { STORE_CONTACT } from "./customer-message";

export async function customerOrderSnapshot(db: D1Database, orderId: string) {
  return db
    .prepare(
      `SELECT o.order_number,o.customer_name,o.customer_email,o.currency,o.total_bani,
      o.subtotal_bani,o.discount_bani,o.shipping_bani,o.payment_method_requested,o.shipping_option_requested,
      EXISTS(SELECT 1 FROM order_tags WHERE order_id=o.id AND tag='gift_direct_en') OR
      EXISTS(SELECT 1 FROM corporate_requests WHERE order_id=o.id AND json_extract(details_json,'$.lang')='en') AS english,
      EXISTS(SELECT 1 FROM order_tags WHERE order_id=o.id AND tag='gift_no_price_labels') OR
      EXISTS(SELECT 1 FROM order_gifts WHERE order_id=o.id) AS is_gift,
      EXISTS(SELECT 1 FROM order_tags WHERE order_id=o.id AND tag='corporate_b2b') AS is_corporate,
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
      english: number;
      is_gift: number;
      is_corporate: number;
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
function deliveryEstimate(value: string | null, en: boolean) {
  const match = /^(\d{4}-\d{2}-\d{2})(?:T.*)?$/.exec(value ?? "");
  if (!match) return null;
  const date = new Date(match[1] + "T12:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== match[1]) return null;
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest" }).format(
    new Date(),
  );
  if (match[1] < today) return null;
  return formatMagicExpressDay(match[1], en ? "en" : "ro");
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
  const en = Boolean(order.english);
  const t = (ro: string, english: string) => (en ? english : ro);
  const sections: Section[] = [{ lines: intro.split(/\n\s*\n/) }];
  const money = (bani: number) =>
    new Intl.NumberFormat(en ? "en-GB" : "ro-RO", {
      style: "currency",
      currency: order.currency,
    }).format(bani / 100);
  const isGift = Boolean(order.is_gift || gift);
  const locker = order.shipping_option_requested === "easybox" || !!order.locker_name;
  const estimate = deliveryEstimate(order.delivery_estimate, en);
  if (kind === "order_confirmation") {
    sections.push({
      heading: t("În comanda ta", "In your order"),
      lines: items.map((item) =>
        [
          `${item.quantity} × ${item.product_name}`,
          item.variant_name && item.variant_name !== "Standard" ? item.variant_name : "",
          item.melody_name &&
          !item.product_name
            .toLocaleLowerCase("ro")
            .includes(item.melody_name.toLocaleLowerCase("ro"))
            ? `${t("Melodie", "Tune")}: ${item.melody_name}`
            : "",
          money(item.line_total_bani),
        ]
          .filter(Boolean)
          .join(" · "),
      ),
    });
    if (items.some((i) => i.studio_configuration_id)) {
      const benefit = items.find((i) => i.workshop_benefit)?.workshop_benefit;
      sections.push({
        heading: t("Cutiuța ta personalizată", "Your personalised music box"),
        lines: [
          t(
            "Am salvat configurația aleasă pentru atelier. Dacă observi o greșeală, răspunde cât mai repede la acest e-mail. Verificăm dacă mai putem interveni înainte de producție.",
            "We saved your design. If you noticed an error, reply as soon as possible so we can check whether a change is still possible before production.",
          ),
          ...(benefit ? [benefit] : []),
        ],
      });
    }
    if (order.is_corporate)
      sections.push({
        heading: t("Cadouri corporate", "Corporate gifts"),
        lines: [
          t(
            "Verifică numărul de cutiuțe și detaliile ofertei acceptate. Pentru orice clarificare, răspunde la acest mesaj cu numărul comenzii.",
            "Please check the quantity against your agreed quote. Reply with your order number if you have any questions.",
          ),
        ],
      });
    const delivery = locker
      ? `${t("La locker", "Locker")}${order.locker_name ? " · " + order.locker_name : ""}`
      : order.shipping_option_requested === "manual_confirmation"
        ? t("Prin confirmare cu echipa", "To be agreed with our team")
        : t("Prin curier, la adresă", "Courier delivery to the selected address");
    const payment: Record<string, string> = {
      card: t("Card · plată confirmată", "Card payment confirmed"),
      cash_on_delivery: t("Ramburs", "Cash on delivery"),
      bank_transfer: t("Transfer bancar", "Bank transfer"),
    };
    sections.push({
      heading: t("Plată și livrare", "Payment and delivery"),
      lines: [
        `${t("Produse", "Items")} · ${money(order.subtotal_bani)}`,
        ...(order.discount_bani
          ? [`${t("Reducere", "Discount")} · −${money(order.discount_bani)}`]
          : []),
        order.shipping_pending
          ? t("Transport · costul urmează să fie confirmat", "Shipping cost to be confirmed")
          : `${t("Transport", "Shipping")} · ${money(order.shipping_bani)}`,
        `${order.shipping_pending ? t("Total înainte de confirmarea transportului", "Total before shipping confirmation") : t("Total comandă", "Order total")} · ${money(order.total_bani)}`,
        payment[order.payment_method_requested] ??
          t("Plată conform comenzii", "As agreed when ordering"),
        delivery,
        ...(order.courier_name ? [`${t("Curier", "Courier")} · ${order.courier_name}`] : []),
        ...(items.some((item) => item.service_offering_id === "extra-priority")
          ? [
              t(
                "Pregătire în atelier · cu prioritate. Termenul de predare se confirmă separat.",
                "Priority preparation. We will confirm dispatch timing separately.",
              ),
            ]
          : []),
        estimate
          ? `${t("Livrare estimată", "Estimated delivery")} · ${estimate}`
          : t(
              "Termenul estimat va fi disponibil după confirmarea curierului.",
              "Delivery timing will be available after carrier confirmation.",
            ),
      ],
    });
    const received = locker
      ? isGift
        ? "destinatarul a ridicat cadoul din locker"
        : "coletul a fost ridicat din locker"
      : isGift
        ? "destinatarul a primit cadoul"
        : "ai primit coletul";
    sections.push({
      heading: t("Factura electronică", "Electronic invoice"),
      lines: [
        order.payment_method_requested === "bank_transfer"
          ? t(
              "Pentru plata prin transfer bancar, facturarea se face conform ofertei acceptate. Pentru detalii despre factură, răspunde la acest e-mail.",
              "Bank transfer invoicing follows the accepted quote. Reply to this email with any invoice questions.",
            )
          : en
            ? `We issue the invoice when the courier confirms ${locker ? "collection from the locker" : "delivery to the recipient"}. We email it to the address used for this order.`
            : `Emitem factura după ce curierul confirmă că ${received}. O primești online, prin e-mail, la adresa folosită la comandă.`,
        ...(isGift
          ? [
              t(
                "Factura este destinată doar cumpărătorului și nu este inclusă în coletul cadou.",
                "Only the buyer receives the invoice. It is not included in the gift parcel.",
              ),
            ]
          : []),
      ],
    });
  }
  if (kind === "order_shipped") {
    const tracking =
      order.tracking_url === SAMEDAY_TRACKING_URL
        ? SAMEDAY_TRACKING_URL
        : smartShipTrackingUrl(order.tracking_url);
    if (tracking || order.courier_name || order.locker_name || estimate)
      sections.push({
        heading: t("Detalii de livrare", "Delivery details"),
        lines: [
          ...(order.courier_name ? [`${t("Curier", "Courier")} · ${order.courier_name}`] : []),
          ...(order.locker_name
            ? [`${t("Punct de ridicare", "Collection point")} · ${order.locker_name}`]
            : []),
          ...(estimate ? [`${t("Livrare estimată", "Estimated delivery")} · ${estimate}`] : []),
        ],
        ...(tracking
          ? {
              links: [
                {
                  label: t("Urmărește coletul la curier", "Track with the courier"),
                  href: tracking,
                },
              ],
            }
          : {}),
      });
  }
  if (kind === "order_review") {
    const links = Array.from(
      new Map(
        items
          .filter((i) => i.slug && !i.studio_configuration_id && !order.is_corporate)
          .map((i) => [
            i.slug,
            { label: i.product_name, href: new URL(productPath(i.slug!) + "#recenzii", site).href },
          ]),
      ).values(),
    );
    if (order.is_corporate || items.some((item) => item.studio_configuration_id))
      sections.push({
        heading: t("Spune-ne cum a fost", "Tell us about your experience"),
        lines: [
          t(
            "Ne poți scrie direct, răspunzând la acest e-mail. Ne ajută să știm cum ți s-au părut personalizarea, ambalarea și livrarea.",
            "Reply to this email to tell us about the personalisation, packaging and delivery.",
          ),
        ],
      });
    if (links.length)
      sections.push({
        heading: isGift
          ? t("Cum a fost să trimiți acest cadou?", "Review your gift experience")
          : links.length === 1
            ? t("Lasă o părere despre cutiuța ta", "Review your music box")
            : t("Alege cutiuța despre care vrei să ne scrii", "Choose a music box to review"),
        links,
      });
    sections.push(
      order.has_account
        ? {
            lines: [
              t(
                "Găsești istoricul comenzilor și beneficiile Magic Rewards în contul tău.",
                "View your orders and Magic Rewards in your account.",
              ),
            ],
            links: [
              {
                label: t("Deschide contul meu", "Open my account"),
                href: new URL("/cont", site).href,
              },
            ],
          }
        : {
            lines: [
              t(
                "Dacă vrei să păstrezi comenzile și beneficiile Magic Rewards la îndemână pentru data viitoare, îți poți crea un cont cu adresa folosită la comandă.",
                "You can create an account using the same email address to view your orders and Magic Rewards.",
              ),
            ],
            links: [
              {
                label: t("Creează-ți contul Cutiuța Magică", "Create your account"),
                href: new URL("/auth?role=client", site).href,
              },
            ],
          },
    );
  }
  if (kind === "order_confirmation" && isGift)
    sections.push({
      heading: t("Cadoul tău", "Your gift"),
      lines: [
        t(
          "Pregătim cutiuțele fără etichete comerciale cu preț.",
          "We prepare the music boxes without price tags.",
        ),
      ],
      ...(gift?.url
        ? {
            links: [
              {
                label: t("Deschide dedicația și codul QR", "View your dedication and QR code"),
                href: gift.url,
              },
            ],
          }
        : {}),
    });
  if (trackingUrl && kind !== "order_review")
    sections.push({
      heading: t("Comanda ta, la îndemână", "Your order"),
      links: [
        {
          label: t("Urmărește comanda fără cont", "Track your order without signing in"),
          href: trackingUrl,
        },
      ],
      lines: [
        t(
          "Link personal. Păstrează-l doar pentru tine.",
          "This link is private. Keep it to yourself.",
        ),
      ],
    });
  const heading = {
    order_confirmation: t("Comandă înregistrată", "Order received"),
    order_shipped: t("Coletul este pe drum", "Your parcel is on its way"),
    order_review: t("Cum a fost experiența ta?", "How was your experience?"),
  }[kind];
  return customerMessage(heading + " · " + order.order_number, sections, site, en);
}
