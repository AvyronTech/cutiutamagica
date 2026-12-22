import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { registerCodCollection } from "@/lib/delivery-invoice.functions";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import type { AdminOrder } from "@/lib/admin-contracts";
import { SAMEDAY_EAWB_PROVIDER } from "@/lib/sameday-eawb";
import { OrderGiftPanel } from "./OrderGiftPanel";

const contactClass =
  "inline-flex min-h-9 items-center gap-1.5 rounded-md border border-slate-600 px-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300";

function contactPhone(value: string) {
  const clean = value.trim().replace(/[\s().-]/g, "");
  const phone = /^0\d{9}$/.test(clean)
    ? "+40" + clean.slice(1)
    : clean.replace(/^00/, "+").replace(/^40(?=\d{9}$)/, "+40");
  return /^\+?[1-9]\d{7,14}$/.test(phone) ? phone : "";
}

export function OrderContact({
  order,
  marketplaceManaged,
}: {
  order: AdminOrder;
  marketplaceManaged: boolean;
}) {
  const phone = contactPhone(order.phone);
  const email = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(order.email.trim())
    ? order.email.trim()
    : "";
  const address = [order.address, order.city, order.county]
    .filter(Boolean)
    .filter((part, index, parts) => parts.indexOf(part) === index)
    .join(", ");

  return (
    <section
      className="mb-4 rounded-xl border border-slate-700/60 bg-slate-900 p-3"
      aria-label="Client"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Client
          </h2>
          <p className="text-sm font-semibold text-white [overflow-wrap:anywhere]">
            {order.customer}
          </p>
          {order.phone && <p className="text-xs tabular-nums text-slate-300">{order.phone}</p>}
          {order.email && (
            <p className="text-xs text-slate-300 [overflow-wrap:anywhere]">{order.email}</p>
          )}
          {address && (
            <p className="flex items-start gap-1.5 pt-1 text-xs text-slate-400">
              <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span className="[overflow-wrap:anywhere]">
                <span className="sr-only">Adresă de livrare </span>
                {address}
              </span>
            </p>
          )}
        </div>
        <div className="grid shrink-0 gap-1.5">
          {phone && (
            <a
              href={`tel:${phone}`}
              className={contactClass + " text-emerald-300 hover:bg-emerald-400/10"}
            >
              <Phone className="size-3.5" aria-hidden="true" /> Sună
            </a>
          )}
          {!marketplaceManaged && phone.startsWith("+") && (
            <a
              href={`https://wa.me/${phone.slice(1)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={contactClass + " text-emerald-300 hover:bg-emerald-400/10"}
            >
              <MessageCircle className="size-3.5" aria-hidden="true" /> WhatsApp
            </a>
          )}
          {!marketplaceManaged && email && (
            <a
              href={`mailto:${encodeURIComponent(email).replace("%40", "@")}`}
              className={contactClass + " text-cyan-200 hover:bg-cyan-400/10"}
            >
              <Mail className="size-3.5" aria-hidden="true" /> E-mail
            </a>
          )}
        </div>
      </div>
      <OrderGiftPanel orderId={order.id} />
    </section>
  );
}

function orderDeliveryLabel(order: AdminOrder, marketplaceManaged: boolean) {
  const courier = order.courierName?.trim();
  if (order.shippingOption === "easybox") {
    const source =
      courier ||
      order.pickupPointProvider ||
      (order.shipmentProvider === SAMEDAY_EAWB_PROVIDER ? "SAMEDAY" : "");
    if (/fan[\s-]*(?:box|courier)/i.test(source)) return "Easybox FAN Courier";
    if (/sameday/i.test(source) || (!source && order.channelCode === "website"))
      return "Easybox SAMEDAY";
    return source ? `Locker · ${source}` : "Ridicare din locker";
  }
  if (courier) return courier;
  if (marketplaceManaged) return `Gestionată în ${order.platform}`;
  if (order.shippingOption === "home_delivery") return "Curier la adresă · companie nealocată";
  return order.deliveryMethod;
}

export function OrderDelivery({
  order,
  marketplaceManaged,
}: {
  order: AdminOrder;
  marketplaceManaged: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3 text-xs">
      <dt className="font-medium text-slate-400">Livrare</dt>
      <dd className="min-w-0 text-right">
        <p className="font-semibold text-slate-100">
          {orderDeliveryLabel(order, marketplaceManaged)}
        </p>
        {order.lockerName && <p className="mt-1 text-slate-400">{order.lockerName}</p>}
      </dd>
    </div>
  );
}

/** Customer amounts captured at placement; supplier shipping costs live in the ledger. */
export function OrderAmounts({
  order,
  marketplaceManaged,
}: {
  order: AdminOrder;
  marketplaceManaged: boolean;
}) {
  const money = (value: number) =>
    value.toLocaleString("ro-RO", { style: "currency", currency: order.currency });
  return (
    <div className="space-y-2">
      {order.itemAmounts?.length ? (
        <ul aria-label="Produsele comenzii" className="space-y-2 text-xs">
          {order.itemAmounts.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3">
              <span className="min-w-0 text-slate-200">
                {item.name}{" "}
                <span className="whitespace-nowrap text-slate-400">× {item.quantity}</span>
                {item.serviceId === "extra-priority" ? (
                  <small className="block text-slate-400">O dată pe comandă</small>
                ) : item.extraUnits?.length ? (
                  <small className="block text-slate-400">
                    Cutiuțele {item.extraUnits.map((unit) => unit + 1).join(", ")}
                  </small>
                ) : null}
              </span>
              <span className="shrink-0 tabular-nums text-slate-100">{money(item.total)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-slate-200">{order.products}</p>
      )}
      <dl className="space-y-2 border-t border-slate-700/60 pt-3 text-xs">
        {order.itemsTotal != null && (
          <div className="flex justify-between gap-3">
            <dt className="text-slate-400">
              Produse și servicii{order.discountTotal ? " · după reduceri" : ""}
            </dt>
            <dd className="shrink-0 tabular-nums text-slate-100">{money(order.itemsTotal)}</dd>
          </div>
        )}
        {order.discountTotal != null && order.discountTotal > 0 && (
          <div className="flex justify-between gap-3">
            <dt className="text-slate-400">Reduceri incluse</dt>
            <dd className="shrink-0 tabular-nums text-emerald-300">
              −{money(order.discountTotal)}
            </dd>
          </div>
        )}
        {order.shippingTotal != null && (
          <div className="flex justify-between gap-3">
            <dt className="min-w-0 text-slate-400">
              Transport · {orderDeliveryLabel(order, marketplaceManaged)}
            </dt>
            <dd className="shrink-0 tabular-nums text-slate-100">{money(order.shippingTotal)}</dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-slate-700/60 pt-2">
          <dt className="font-medium text-slate-300">Total comandă</dt>
          <dd className="text-lg font-semibold tabular-nums text-white">{money(order.total)}</dd>
        </div>
      </dl>
      <p className="text-[10px] leading-4 text-slate-400">
        Transportul este suma din comandă pentru client. Costul efectiv facturat magazinului se
        urmărește separat în Livrare.
      </p>
    </div>
  );
}

const PAYMENT_PROVIDERS: Record<string, string> = {
  stripe: "Stripe",
  netopia: "NETOPIA",
  revolut_pay: "Revolut Pay",
};

const PAYMENT_STATES: Record<string, { label: string; tone: string }> = {
  paid: { label: "Plătită", tone: "text-emerald-300" },
  authorized: { label: "Autorizată", tone: "text-cyan-200" },
  unpaid: { label: "Neplătită", tone: "text-amber-200" },
  failed: { label: "Plată eșuată", tone: "text-rose-300" },
  refunded: { label: "Rambursată", tone: "text-rose-300" },
  partially_refunded: { label: "Rambursată parțial", tone: "text-amber-200" },
};

export function OrderPayment({
  order,
  marketplaceManaged,
  confirmedAt,
}: {
  order: AdminOrder;
  marketplaceManaged: boolean;
  confirmedAt?: string;
}) {
  const cashOnDelivery = order.paymentMethod === "cash_on_delivery";
  const locker = order.shippingOption === "easybox";
  const method =
    marketplaceManaged && order.channelCode === "trendyol"
      ? "Metodă neraportată"
      : ({
          card: "Card online",
          cash_on_delivery: locker ? "Card la ridicarea din locker" : "Ramburs la livrare",
          bank_transfer: "Transfer bancar",
          wallet: "Portofel digital",
          gift_card: "Card cadou",
          store_credit: "Credit în magazin",
        }[order.paymentMethod] ?? "Metodă neînregistrată");
  const provider = marketplaceManaged
    ? order.platform
    : cashOnDelivery
      ? ""
      : PAYMENT_PROVIDERS[order.paymentProvider ?? ""];
  const refunded = ["refunded", "partially_refunded"].includes(order.paymentStatus);
  const marketplaceState = refunded
    ? undefined
    : order.marketplacePaymentConfirmed === true
      ? { label: "Plată confirmată în eMAG", tone: "text-emerald-300" }
      : order.marketplacePaymentConfirmed === false
        ? { label: "Plată neconfirmată în eMAG", tone: "text-amber-200" }
        : marketplaceManaged &&
            order.channelCode === "trendyol" &&
            order.paymentStatus === "authorized"
          ? { label: "Decontare prin Trendyol", tone: "text-cyan-200" }
          : undefined;
  const state = marketplaceState ??
    PAYMENT_STATES[order.paymentStatus] ?? {
      label: "Stare neconfirmată",
      tone: "text-slate-300",
    };
  const expected =
    order.status !== "Anulată" &&
    order.status !== "Returnată" &&
    order.paymentStatus === "unpaid" &&
    order.marketplacePaymentConfirmed !== true &&
    cashOnDelivery &&
    order.fulfillmentStatus !== "delivered";

  return (
    <div className="mt-3 flex items-start justify-between gap-3 border-t border-slate-700/60 pt-3 text-xs">
      <dt className="font-medium text-slate-400">Plată</dt>
      <dd className="min-w-0 space-y-1 text-right">
        <p className={`font-semibold ${state.tone}`}>{state.label}</p>
        <p className="text-slate-200">{[method, provider].filter(Boolean).join(" · ")}</p>
        {confirmedAt && <p className="text-slate-400">Confirmată la {confirmedAt}</p>}
        {expected && (
          <p className="text-slate-400">
            {locker ? "La ridicarea coletului" : "La primirea coletului"}
          </p>
        )}
      </dd>
    </div>
  );
}

export function ConfirmCodButton({ order }: { order: AdminOrder }) {
  const [amount, setAmount] = useState(String(order.total));
  const client = useQueryClient();
  const confirm = useServerFn(registerCodCollection);
  const mutation = useMutation({
    mutationFn: () =>
      confirm({ data: { orderId: order.id, amountBani: Math.round(Number(amount) * 100) } }),
    onSuccess: () => {
      toast.success("Ramburs confirmat la curier.");
      void client.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Verifică încasarea la curier."),
  });
  if (
    order.channelCode !== "website" ||
    order.status !== "Livrată" ||
    order.paymentMethod !== "cash_on_delivery" ||
    order.paymentStatus !== "unpaid"
  )
    return null;
  return (
    <form
      className="mt-2 flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (window.confirm("Confirmi suma efectiv încasată de curier, conform portalului?"))
          mutation.mutate();
      }}
    >
      <label className="text-xs text-slate-400">
        Ramburs confirmat (lei)
        <input
          type="number"
          step="0.01"
          required
          min="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="block w-28 rounded border border-slate-600 bg-slate-900 p-2 text-white"
        />
      </label>
      <button
        disabled={mutation.isPending}
        className="rounded border border-emerald-500/40 p-2 text-xs text-emerald-200"
      >
        Confirmă încasarea
      </button>
    </form>
  );
}
