import { AttentionSettingsPanel, AttentionReasons } from "./OrderAttention";
import { OrderMarginPanel } from "./OrderMargins";
import { OrderMagicCards } from "./OrderMagicCards";
import DispatchNoticePanel from "./DispatchNoticePanel";
import DeliveryFailurePanel, { ManualFailureAction } from "./DeliveryFailurePanel";
import { SAMEDAY_EAWB_PROVIDER, SAMEDAY_EAWB_URL } from "@/lib/sameday-eawb";
import { SamedayOrderFulfillment } from "./SamedayOrderFulfillment";
import {
  OrderContact,
  OrderDelivery,
  OrderPayment,
  OrderAmounts,
  ConfirmCodButton,
} from "./OrderDetailSummary";
import * as Dialog from "@radix-ui/react-dialog";
import { lazy, Suspense, useState, useEffect } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Filter,
  Package,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Truck,
  X,
  XCircle,
  Clock,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import {
  ADMIN_ORDER_STATUSES,
  type AdminOrder,
  type AdminOrderStatus,
  type AdminProduct,
} from "@/lib/admin-contracts";
import {
  createAdminOrderEntry,
  getAdminOrder,
  getOrderPage,
  getOrderSections,
  getAdminProducts,
  issueAdminSmartShipAwb,
  reconcileAdminSmartShipAwb,
  retryAdminSmartShipAwb,
  refreshAdminSmartShipTracking,
  updateAdminOrderStatus,
} from "@/lib/admin.functions";
import { TrendyolOperations } from "./TrendyolOperations";
import { MarketplaceFiscalOperations, OrderFiscalActions } from "./MarketplaceFiscal";
import { canTransitionOrderStatus } from "@/lib/order-status";

const OrderWorkshopPhoto = lazy(() =>
  import("./OrderWorkshopPhoto").then(({ OrderWorkshopPhoto }) => ({
    default: OrderWorkshopPhoto,
  })),
);

const localDateTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("ro-RO", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "Europe/Bucharest",
      }).format(date);
};

const PLATFORM_COLORS: Record<string, string> = {
  "Cutiuța Magică": "platform-cutiuta",
  eMAG: "platform-emag",
  Trendyol: "bg-orange-500/15 text-orange-200",
  OLX: "platform-olx",
  Instagram: "platform-instagram",
  TikTok: "platform-tiktok",
  Facebook: "platform-facebook",
  Vinted: "platform-vinted",
  "Okazii.ro": "bg-rose-500/15 text-rose-200",
  "Google Merchant Center": "bg-blue-500/15 text-blue-200",
};

const SALES_CHANNELS = [
  {
    code: "website",
    label: "Magazin online",
    platform: "Cutiuța Magică",
    kind: "Comenzi directe",
    color: "bg-violet-400",
  },
  { code: "emag", label: "eMAG", platform: "eMAG", kind: "Marketplace", color: "bg-amber-400" },
  { code: "olx", label: "OLX", platform: "OLX", kind: "Import manual", color: "bg-emerald-400" },
  {
    code: "okazii",
    label: "Okazii",
    platform: "Okazii.ro",
    kind: "Import manual",
    color: "bg-rose-400",
  },
  {
    code: "google_merchant",
    label: "Google Merchant",
    platform: "Google Merchant Center",
    kind: "Catalog și atribuire",
    color: "bg-blue-400",
  },
] as const;

function StatusIcon({ status }: { status: AdminOrderStatus }) {
  switch (status) {
    case "Nouă":
      return <AlertCircle className="h-3.5 w-3.5 text-blue-400" />;
    case "Procesare":
      return <Clock className="h-3.5 w-3.5 text-amber-400" />;
    case "Expediată":
      return <Truck className="h-3.5 w-3.5 text-purple-400" />;
    case "Livrată":
      return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />;
    case "Returnată":
      return <RotateCcw className="h-3.5 w-3.5 text-red-400" />;
    case "Anulată":
      return <XCircle className="h-3.5 w-3.5 text-slate-400" />;
  }
}

function StatusBadge({ status }: { status: AdminOrderStatus }) {
  const colors: Record<AdminOrderStatus, string> = {
    Nouă: "border-blue-500/30 bg-blue-500/20 text-blue-300",
    Procesare: "border-amber-500/30 bg-amber-500/20 text-amber-300",
    Expediată: "border-purple-500/30 bg-purple-500/20 text-purple-300",
    Livrată: "border-emerald-500/30 bg-emerald-500/20 text-emerald-300",
    Returnată: "border-red-500/30 bg-red-500/20 text-red-300",
    Anulată: "border-slate-500/30 bg-slate-500/20 text-slate-300",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium ${colors[status]}`}
    >
      <StatusIcon status={status} />
      {status}
    </span>
  );
}

function PlatformBadge({ platform }: { platform: string }) {
  return (
    <span
      className={`rounded px-2 py-0.5 text-[10px] font-medium ${PLATFORM_COLORS[platform] ?? "bg-slate-700 text-slate-200"}`}
    >
      {platform === "Cutiuța Magică" ? "Magazin online" : platform}
    </span>
  );
}

const SHIPMENT_STATES: Record<string, { label: string; tone: string }> = {
  draft: { label: "În pregătire", tone: "text-slate-300" },
  label_created: { label: "AWB emis", tone: "text-blue-300" },
  picked_up: { label: "Preluat de curier", tone: "text-cyan-300" },
  in_transit: { label: "În tranzit", tone: "text-violet-300" },
  delivered: { label: "Livrat", tone: "text-emerald-300" },
  returned: { label: "Returnat", tone: "text-rose-300" },
  cancelled: { label: "Anulat", tone: "text-slate-300" },
  exception: { label: "Necesită verificare", tone: "text-amber-300" },
};

function OrderDetailPanel({
  order,
  onClose,
  onUpdateStatus,
  onAwbAction,
  onSamedayAwbRegistered,
  onTrackingRefresh,
  onWorkshopPhotoSaved,
}: {
  order: AdminOrder;
  onClose: () => void;
  onUpdateStatus: (status: AdminOrderStatus, confirmedCodAmountBani?: number) => Promise<void>;
  onAwbAction: (mode: "issue" | "reconcile" | "retry") => Promise<void>;
  onTrackingRefresh: () => Promise<void>;
  onWorkshopPhotoSaved: () => void;
  onSamedayAwbRegistered: (result: { awb: string; trackingUrl: string }) => void;
}) {
  const [statusChoice, setStatusChoice] = useState<AdminOrderStatus | null>(null);
  const currentStatus = statusChoice ?? order.status;
  const [isSaving, setIsSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [awbBusy, setAwbBusy] = useState(false);
  const [trackingBusy, setTrackingBusy] = useState(false);
  const marketplaceManaged =
    order.channelCode === "trendyol" ||
    (order.channelCode === "emag" && order.id.startsWith("emag-"));
  const directEasybox = order.channelCode === "website" && order.shippingOption === "easybox";
  const samedayShipment = order.shipmentProvider === SAMEDAY_EAWB_PROVIDER;
  const smartshipShipment = order.shipmentProvider === "smartship";
  const canRefreshTracking = (smartshipShipment || samedayShipment) && Boolean(order.shipmentId);
  const shipmentState = order.shipmentStatus ? SHIPMENT_STATES[order.shipmentStatus] : undefined;
  const trackingActionCount =
    Number(Boolean(order.awb)) + Number(Boolean(order.trackingUrl)) + Number(canRefreshTracking);
  const awaitingOnlinePayment =
    !marketplaceManaged &&
    order.paymentMethod === "card" &&
    order.paymentStatus !== "paid" &&
    order.status !== "Anulată";
  const canIssueDirectInvoice =
    order.channelCode === "website" &&
    !awaitingOnlinePayment &&
    !order.deliveryRefused &&
    (order.paymentMethod === "card" || order.status === "Livrată") &&
    order.status !== "Anulată" &&
    order.status !== "Returnată";

  async function handleAwb(mode: "issue" | "reconcile" | "retry") {
    if (
      mode !== "reconcile" &&
      !window.confirm(
        `Emiți AWB-ul SmartShip pentru ${order.orderNumber}? Operația poate avea cost și poate comanda ridicarea coletului.`,
      )
    )
      return;
    setAwbBusy(true);
    try {
      await onAwbAction(mode);
    } finally {
      setAwbBusy(false);
    }
  }

  const save = async () => {
    if (currentStatus === order.status) {
      onClose();
      return;
    }
    if (
      currentStatus === "Expediată" &&
      samedayShipment &&
      !window.confirm("Confirmi din SAMEDAY că a fost preluat coletul de către curier din locker?")
    )
      return;
    if (
      currentStatus === "Livrată" &&
      samedayShipment &&
      !window.confirm(
        order.paymentMethod === "cash_on_delivery"
          ? `Confirmi din SAMEDAY că destinatarul a ridicat coletul și a achitat exact ${order.total.toLocaleString("ro-RO")} ${order.currency}? Facturarea automată așteaptă confirmarea din tracking; emiterea manuală rămâne disponibilă.`
          : "Confirmi din SAMEDAY că destinatarul a ridicat coletul?",
      )
    )
      return;
    setIsSaving(true);
    try {
      await onUpdateStatus(
        currentStatus,
        currentStatus === "Livrată" && samedayShipment && order.paymentMethod === "cash_on_delivery"
          ? Math.round(order.total * 100)
          : undefined,
      );
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const copyAwb = async () => {
    if (!order.awb) return;
    try {
      await navigator.clipboard.writeText(order.awb);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Copierea nu este disponibilă. Poți selecta numărul AWB din detaliile comenzii.");
    }
  };

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[92dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-xl border border-[#334155] bg-[#1E293B] p-4 focus:outline-none sm:p-5 md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:rounded-xl md:p-6">
          <Dialog.Description className="sr-only">
            Detaliile, livrarea și documentele comenzii.
          </Dialog.Description>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-500/20">
                <Package className="h-5 w-5 text-purple-400" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-white">
                  {order.orderNumber}
                </Dialog.Title>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <PlatformBadge platform={order.platform} />
                  <span className="text-[10px] text-slate-400">{order.date}</span>
                  <StatusBadge status={order.status} />
                </div>
              </div>
            </div>
            <Dialog.Close
              className="inline-grid size-10 place-items-center rounded-lg text-slate-300 hover:bg-[#334155] focus-visible:outline-2 focus-visible:outline-cyan-300"
              aria-label="Închide"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </Dialog.Close>
          </div>

          {order.corporate && (
            <Link
              to="/admin/corporate"
              search={{ requestId: order.id }}
              className="mb-3 inline-flex rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-200"
            >
              Cadouri Corporate B2B · vezi configurația și oferta ↗
            </Link>
          )}
          <OrderContact order={order} marketplaceManaged={marketplaceManaged} />
          {Boolean(order.magicCards?.length) && <OrderMagicCards cards={order.magicCards!} />}

          <section className="mb-4 rounded-xl border border-[#334155]/50 bg-[#0F172A] p-3 text-sm">
            {awaitingOnlinePayment && (
              <p className="mb-3 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-amber-100">
                Plata online nu este confirmată. Această solicitare nu poate fi pregătită sau
                expediată.
              </p>
            )}
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Comandă
            </p>
            <OrderAmounts order={order} marketplaceManaged={marketplaceManaged} />
            <OrderMarginPanel id={order.id} />
            <dl className="mt-3">
              <OrderDelivery order={order} marketplaceManaged={marketplaceManaged} />
              <OrderPayment
                order={order}
                marketplaceManaged={marketplaceManaged}
                confirmedAt={
                  order.paymentConfirmedAt ? localDateTime(order.paymentConfirmedAt) : undefined
                }
              />
            </dl>
            <ConfirmCodButton order={order} />
            {!marketplaceManaged && (
              <>
                {order.deliveryRefused && (
                  <p className="mt-3 text-xs text-rose-200">
                    Refuzată la primire.{" "}
                    {order.fulfillmentStatus === "returned"
                      ? "Returul coletului este confirmat de curier."
                      : "Returul fizic al coletului nu este încă confirmat."}{" "}
                    E-mailurile automate pentru această comandă sunt oprite.
                  </p>
                )}
                {order.deliveryRefused && <DeliveryFailurePanel orderId={order.id} />}
                {!order.deliveryRefused && order.status === "Expediată" && order.awb && (
                  <ManualFailureAction orderId={order.id} />
                )}
                {shipmentState && (
                  <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs">
                    <span className="text-slate-400">
                      {samedayShipment ? "Status SAMEDAY" : "Status SmartShip"}
                    </span>
                    <strong className={shipmentState.tone}>{shipmentState.label}</strong>
                    {order.shipmentUpdatedAt && (
                      <span className="text-slate-400">
                        · {localDateTime(order.shipmentUpdatedAt)}
                      </span>
                    )}
                  </div>
                )}
                {trackingActionCount > 0 && (
                  <div
                    aria-label="Acțiuni de urmărire"
                    className={`mt-2 grid gap-1.5 ${trackingActionCount === 3 ? "grid-cols-3" : trackingActionCount === 2 ? "grid-cols-2" : "grid-cols-1"}`}
                  >
                    {order.awb && (
                      <button
                        type="button"
                        onClick={copyAwb}
                        aria-label={`Copiază AWB ${order.awb}`}
                        className="grid min-h-11 min-w-0 place-content-center gap-0.5 rounded-lg border border-slate-600 px-1 text-center text-xs text-violet-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-300"
                      >
                        <span className="inline-flex items-center justify-center gap-1">
                          <Copy className="size-3 shrink-0" aria-hidden="true" />{" "}
                          {copied ? "Copiat" : "AWB"}
                        </span>
                        <span className="text-[10px] tabular-nums [overflow-wrap:anywhere]">
                          {order.awb}
                        </span>
                      </button>
                    )}
                    {order.trackingUrl && (
                      <a
                        href={order.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-cyan-300/30 px-1.5 text-center text-xs font-medium text-cyan-200 hover:bg-cyan-400/10 focus-visible:outline-2 focus-visible:outline-cyan-300"
                      >
                        <ExternalLink
                          className="hidden size-3.5 shrink-0 sm:block"
                          aria-hidden="true"
                        />
                        {samedayShipment
                          ? "Urmărește la SAMEDAY"
                          : "Urmărește coletul la SmartShip"}
                      </a>
                    )}
                    {canRefreshTracking && (
                      <button
                        type="button"
                        disabled={trackingBusy}
                        onClick={async () => {
                          setTrackingBusy(true);
                          try {
                            await onTrackingRefresh();
                          } finally {
                            setTrackingBusy(false);
                          }
                        }}
                        className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-cyan-300/30 px-1.5 text-center text-xs font-semibold text-cyan-200 hover:bg-cyan-400/10 focus-visible:outline-2 focus-visible:outline-cyan-300 disabled:opacity-50"
                      >
                        <RefreshCw
                          className="hidden size-3.5 shrink-0 sm:block"
                          aria-hidden="true"
                        />
                        {trackingBusy ? "Verificăm…" : "Actualizează trackingul"}
                      </button>
                    )}
                  </div>
                )}
                {!order.awb && order.awbRequestStatus && (
                  <p className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/5 p-2.5 text-xs text-amber-200">
                    {order.awbRequestErrorCode === "SMARTSHIP_AWB_605"
                      ? "Credit SmartShip insuficient. Alimentează contul, apoi verifică AWB-ul după numărul comenzii înainte de o nouă emitere."
                      : "SmartShip nu a confirmat emiterea AWB. Verifică după numărul comenzii înainte de o nouă încercare."}
                  </p>
                )}
                {!order.awb && order.awbRequestStatus && (
                  <button
                    type="button"
                    disabled={awbBusy}
                    onClick={() => void handleAwb("reconcile")}
                    className="mt-2 min-h-10 w-full rounded-lg border border-amber-400/30 px-3 text-xs font-medium text-amber-200 disabled:opacity-50"
                  >
                    {awbBusy ? "Verificăm…" : "Verifică AWB după numărul comenzii"}
                  </button>
                )}
                {!directEasybox && !order.awb && order.awbRequestStatus === "needs_review" && (
                  <button
                    type="button"
                    disabled={awbBusy || awaitingOnlinePayment}
                    onClick={() => void handleAwb("retry")}
                    className="mt-2 min-h-10 w-full rounded-lg border border-cyan-300/30 px-3 text-xs font-medium text-cyan-200 disabled:opacity-50"
                  >
                    {awbBusy ? "Verificăm…" : "Verifică și reîncearcă emiterea AWB"}
                  </button>
                )}
                {directEasybox && order.shipmentProvider !== "smartship" && (
                  <SamedayOrderFulfillment
                    key={order.id}
                    order={order}
                    onRegistered={onSamedayAwbRegistered}
                  />
                )}
                {!directEasybox &&
                  !order.awb &&
                  !order.awbRequestStatus &&
                  (Boolean(order.smartshipCourierId) ||
                    (order.channelCode === "website" &&
                      order.shippingOption === "home_delivery")) && (
                    <button
                      type="button"
                      disabled={
                        awbBusy ||
                        (order.paymentMethod === "card" && order.paymentStatus !== "paid")
                      }
                      onClick={() => void handleAwb("issue")}
                      className="mt-3 min-h-10 w-full rounded-lg bg-cyan-300 px-3 text-xs font-semibold text-[#07111f] disabled:opacity-50"
                    >
                      {awbBusy
                        ? "Emitem AWB…"
                        : order.smartshipCourierId
                          ? "Emite AWB SmartShip"
                          : "Alege curierul disponibil și emite AWB"}
                    </button>
                  )}
              </>
            )}
          </section>

          {order.personalized && (
            <Link
              to="/admin/personalizations"
              search={{ orderId: order.id }}
              className="mb-4 inline-flex min-h-10 items-center rounded-lg border border-violet-300/30 px-3 text-xs font-medium text-violet-200 hover:bg-violet-400/10"
            >
              Vezi dosarul din atelier
            </Link>
          )}
          {order.manualWorkshop && (
            <Suspense
              fallback={
                <p role="status" className="mb-4 text-xs text-slate-400">
                  Verificăm personalizarea…
                </p>
              }
            >
              <OrderWorkshopPhoto orderId={order.id} onSaved={onWorkshopPhotoSaved} />
            </Suspense>
          )}
          <OrderFiscalActions
            key={order.id}
            id={order.id}
            channel={order.channelCode}
            canIssueDirectInvoice={canIssueDirectInvoice}
            shippingDocument={
              smartshipShipment && order.awb ? (
                <a
                  href={`/api/v1/admin/shipping/orders/${encodeURIComponent(order.id)}/label`}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-cyan-300/30 px-2 text-xs font-medium text-cyan-200 hover:bg-cyan-400/10 focus-visible:outline-2 focus-visible:outline-cyan-300"
                >
                  <Download className="size-3.5 shrink-0" aria-hidden="true" /> Descarcă AWB colet
                </a>
              ) : samedayShipment && order.awb ? (
                <a
                  href={SAMEDAY_EAWB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-cyan-200 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-cyan-300"
                >
                  <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" /> Deschide
                  eticheta în eAWB
                </a>
              ) : (
                <p className="text-xs text-slate-400">Eticheta AWB nu este disponibilă încă.</p>
              )
            }
          />

          {!marketplaceManaged && <DispatchNoticePanel orderId={order.id} />}
          {marketplaceManaged && <DeliveryFailurePanel orderId={order.id} />}
          {marketplaceManaged ? (
            <p className="mb-3 text-xs text-slate-300">
              Statusul se sincronizează din {order.channelCode === "trendyol" ? "Trendyol" : "eMAG"}
              .
            </p>
          ) : (
            <section className="mb-4 rounded-xl border border-[#334155]/50 bg-[#0F172A] p-3">
              <p className="mb-2 text-xs font-semibold text-slate-300">Actualizează statusul</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ADMIN_ORDER_STATUSES.map((status) => {
                  const allowed =
                    canTransitionOrderStatus(order.status, status) &&
                    (!order.deliveryRefused || status === order.status) &&
                    (!order.manualWorkshopPhotoPending ||
                      (order.manualDropoffConfirmed && ["Expediată", "Livrată"].includes(status)) ||
                      status === "Anulată" ||
                      status === order.status) &&
                    (!awaitingOnlinePayment || status === "Anulată" || status === order.status);
                  return (
                    <button
                      key={status}
                      type="button"
                      disabled={!allowed || isSaving}
                      onClick={() => setStatusChoice(status)}
                      className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                        currentStatus === status
                          ? "border-purple-500/50 bg-purple-600/30 text-purple-200"
                          : "border-[#334155] bg-[#1E293B] text-slate-400"
                      }`}
                    >
                      <StatusIcon status={status} /> {status}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <div className="flex flex-wrap gap-2">
            {!marketplaceManaged && (
              <button
                type="button"
                onClick={save}
                disabled={isSaving}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-purple-600 py-2.5 text-sm font-medium text-white disabled:opacity-50"
              >
                {isSaving ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Salvează statusul
              </button>
            )}
            <a
              href={`/admin/qr-generator?order=${encodeURIComponent(order.orderNumber)}`}
              className="flex items-center justify-center gap-2 rounded-lg bg-[#334155] px-4 py-2.5 text-sm font-medium text-white"
            >
              <QrCode className="h-4 w-4" aria-hidden="true" /> Cod QR
            </a>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

type ManualOrderInput = {
  channelCode: (typeof SALES_CHANNELS)[number]["code"];
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  productId: string;
  quantity: number;
  shippingBani: number;
  externalOrderId?: string;
  internalNote?: string;
};

function CreateOrderDialog({
  products,
  saving,
  onClose,
  onCreate,
}: {
  products: AdminProduct[];
  saving: boolean;
  onClose: () => void;
  onCreate: (data: ManualOrderInput) => Promise<void>;
}) {
  const inputClass =
    "mt-1.5 w-full rounded-lg border border-[#334155] bg-[#0b1423] px-3 py-2.5 text-sm text-white outline-none focus:border-purple-400/60";
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm md:items-center md:p-4">
      <form
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-[#334155] bg-[#111b2d] p-5 md:rounded-2xl md:p-6"
        onSubmit={async (event) => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          await onCreate({
            channelCode: String(values.get("channelCode")) as ManualOrderInput["channelCode"],
            customerName: String(values.get("customerName")),
            customerPhone: String(values.get("customerPhone")),
            customerEmail: String(values.get("customerEmail") || ""),
            productId: String(values.get("productId")),
            quantity: Number(values.get("quantity")),
            shippingBani: Math.round(Number(values.get("shipping")) * 100),
            externalOrderId: String(values.get("externalOrderId") || ""),
            internalNote: String(values.get("internalNote") || ""),
          });
        }}
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-purple-300">
              Intrare asistată
            </p>
            <h2 className="mt-1 text-xl font-bold text-white">Adaugă o comandă</h2>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Pornește neplătită și neexpediată; stocul nu este rezervat automat.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-[#223048]"
            aria-label="Închide"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs text-slate-400">
            Canal
            <select name="channelCode" required className={inputClass}>
              {SALES_CHANNELS.map((channel) => (
                <option key={channel.code} value={channel.code}>
                  {channel.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-slate-400">
            Referință externă (opțional)
            <input name="externalOrderId" maxLength={120} className={inputClass} />
          </label>
          <label className="text-xs text-slate-400">
            Nume client
            <input
              name="customerName"
              required
              minLength={2}
              maxLength={120}
              className={inputClass}
            />
          </label>
          <label className="text-xs text-slate-400">
            Telefon
            <input
              name="customerPhone"
              required
              inputMode="tel"
              placeholder="07…"
              className={inputClass}
            />
          </label>
          <label className="text-xs text-slate-400 sm:col-span-2">
            E-mail (opțional)
            <input name="customerEmail" type="email" className={inputClass} />
          </label>
          <label className="text-xs text-slate-400 sm:col-span-2">
            Produs disponibil
            <select name="productId" required className={inputClass} defaultValue="">
              <option value="" disabled>
                Alege produsul
              </option>
              {products
                .filter((product) => product.status === "activ" && product.price > 0)
                .map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} · {product.price.toLocaleString("ro-RO")} lei
                  </option>
                ))}
            </select>
          </label>
          <label className="text-xs text-slate-400">
            Bucăți
            <input
              name="quantity"
              type="number"
              min="1"
              max="20"
              defaultValue="1"
              required
              className={inputClass}
            />
          </label>
          <label className="text-xs text-slate-400">
            Livrare (lei)
            <input
              name="shipping"
              type="number"
              min="0"
              max="1000"
              step="0.01"
              defaultValue="25"
              required
              className={inputClass}
            />
          </label>
          <label className="text-xs text-slate-400 sm:col-span-2">
            Notă internă (opțional)
            <textarea name="internalNote" rows={3} maxLength={1000} className={inputClass} />
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#334155] px-4 py-2.5 text-sm text-slate-300"
          >
            Renunță
          </button>
          <button
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}{" "}
            Creează comanda
          </button>
        </div>
      </form>
    </div>
  );
}

function exportOrdersCsv(orders: AdminOrder[]): void {
  const columns = [
    "Număr",
    "Canal",
    "Client",
    "Produse",
    "Total",
    "Monedă",
    "Status",
    "Data",
    "AWB",
  ];
  const quote = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const rows = orders.map((order) => [
    order.orderNumber,
    order.platform,
    order.customer,
    order.products,
    order.total,
    order.currency,
    order.status,
    order.date,
    order.awb ?? "",
  ]);
  const csv = [columns, ...rows].map((row) => row.map(quote).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `comenzi-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function Orders({
  orderId,
  clearOrderLink,
}: {
  orderId?: string;
  clearOrderLink: () => void;
}) {
  const queryClient = useQueryClient();
  const fetchOrders = useServerFn(getOrderPage);
  const fetchSections = useServerFn(getOrderSections);
  const fetchOrder = useServerFn(getAdminOrder);
  const fetchProducts = useServerFn(getAdminProducts);
  const createOrder = useServerFn(createAdminOrderEntry);
  const changeOrderStatus = useServerFn(updateAdminOrderStatus);
  const issueAwb = useServerFn(issueAdminSmartShipAwb);
  const reconcileAwb = useServerFn(reconcileAdminSmartShipAwb);
  const retryAwb = useServerFn(retryAdminSmartShipAwb);
  const refreshTracking = useServerFn(refreshAdminSmartShipTracking);
  const [searchTerm, setSearchTerm] = useState("");
  const [section, setSection] = useState("all");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchTerm.trim()), 200);
    return () => clearTimeout(timer);
  }, [searchTerm]);
  const [selectedStatus, setSelectedStatus] = useState<AdminOrderStatus | "Toate">("Toate");
  const [productId, setProductId] = useState("");
  const [personalized, setPersonalized] = useState(false);
  const [attention, setAttention] = useState(false);
  const [activeOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [operationsOpen, setOperationsOpen] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  const filters = {
    section,
    search,
    status: selectedStatus,
    productId: productId || undefined,
    personalized: personalized || undefined,
    attention: attention || undefined,
  };
  const sectionsQuery = useQuery({
    queryKey: ["admin", "orders", "sections"],
    queryFn: () => fetchSections(),
    staleTime: 30_000,
  });
  const ordersQuery = useInfiniteQuery({
    queryKey: ["admin", "orders", "list", filters],
    initialPageParam: undefined as { placedAt: string; id: string } | undefined,
    queryFn: ({ pageParam }) => fetchOrders({ data: { ...filters, cursor: pageParam } }),
    getNextPageParam: (last) => last.next ?? undefined,
    staleTime: 30_000,
  });
  const [exporting, setExporting] = useState(false);
  async function exportSelection() {
    if (exporting) return;
    setExporting(true);
    try {
      const first = await fetchOrders({ data: filters });
      const rows = [...first.orders];
      let next = first.next;
      while (next) {
        const page = await fetchOrders({ data: { ...filters, cursor: next } });
        rows.push(...page.orders);
        next = page.next;
      }
      exportOrdersCsv(rows);
    } catch {
      toast.error("Exportul nu a putut fi finalizat.");
    } finally {
      setExporting(false);
    }
  }
  const productsQuery = useQuery({
    queryKey: ["admin", "products"],
    queryFn: () => fetchProducts(),
    staleTime: 30_000,
    enabled: showCreate,
  });

  const createMutation = useMutation({
    mutationFn: (data: ManualOrderInput) => createOrder({ data }),
    onSuccess: async () => {
      setShowCreate(false);
      toast.success("Comanda a fost adăugată");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "order-trend"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "business-hub"] }),
      ]);
    },
    onError: (error) =>
      toast.error("Comanda nu a putut fi creată", {
        description: error instanceof Error ? error.message : "Verifică datele introduse.",
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      order,
      status,
      confirmedCodAmountBani,
    }: {
      order: AdminOrder;
      status: AdminOrderStatus;
      confirmedCodAmountBani?: number;
    }) =>
      changeOrderStatus({
        data: {
          orderId: order.id,
          status,
          expectedVersion: order.version,
          confirmedCodAmountBani,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "order", orderId] });
      queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "order-trend"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "business-hub"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "analytics"] });
      toast.success("Statusul comenzii a fost actualizat");
    },
    onError: (error) => {
      toast.error("Statusul nu a putut fi actualizat", {
        description:
          error instanceof Error ? error.message : "Reîncarcă datele și încearcă din nou.",
      });
      ordersQuery.refetch();
    },
  });

  const orders = ordersQuery.data?.pages.flatMap((page) => page.orders) ?? [];
  const openedOrderId = activeOrder?.id ?? orderId;
  const detailKey = ["admin", "order", openedOrderId];
  const orderDetail = useQuery({
    queryKey: detailKey,
    queryFn: () => fetchOrder({ data: { orderId: openedOrderId! } }),
    enabled: Boolean(openedOrderId),
    retry: false,
  });
  const selectedOrder =
    orderDetail.data ?? activeOrder ?? orders.find((order) => order.id === orderId);
  const closeOrder = () => {
    setSelectedOrder(null);
    if (orderId) clearOrderLink();
  };
  const channels = sectionsQuery.data?.channels ?? [];
  const hiddenChannels = new Set(["esteto", "vinted"]);
  const marketplaces = channels
    .filter((c) => c.kind === "marketplace" && !hiddenChannels.has(c.code))
    .map((c) => (c.code === "emag" ? { ...c, name: "eMAG" } : c))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ro"));
  const allCount = channels.reduce((sum, c) => sum + c.count, 0);
  const channelTabs = [
    {
      code: "website",
      name: "Magazin online",
      count: channels.find((c) => c.code === "website")?.count ?? 0,
    },
    {
      code: "marketplaces",
      name: "Marketplace-uri",
      count: marketplaces.reduce((sum, c) => sum + c.count, 0),
    },
    ...marketplaces,
    ...channels.filter(
      (c) =>
        c.code !== "website" &&
        c.kind !== "marketplace" &&
        c.count > 0 &&
        !hiddenChannels.has(c.code),
    ),
  ];
  const sectionName =
    section === "all" ? "Toate comenzile" : channelTabs.find((tab) => tab.code === section)?.name;
  const tabClass =
    "shrink-0 whitespace-nowrap rounded-lg border border-slate-600 px-2.5 py-2 text-sm text-slate-200 aria-pressed:border-purple-400 aria-pressed:bg-purple-900 aria-pressed:text-white";
  const filterClass =
    "min-w-0 max-w-full rounded-lg border border-[#334155] bg-[#0F172A] px-3 py-2.5 text-sm text-slate-200";
  return (
    <div className="space-y-3 md:space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-white md:text-2xl">Comenzi</h1>
          <p className="mt-1 text-xs text-slate-400 md:text-sm">{sectionName}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 rounded-lg bg-purple-600 px-3 py-2.5 text-xs font-semibold text-white shadow-lg shadow-purple-950/30 hover:bg-purple-500"
          >
            <Plus className="h-4 w-4" /> Adaugă comandă
          </button>
          <button
            type="button"
            onClick={() => queryClient.invalidateQueries({ queryKey: ["admin", "orders"] })}
            disabled={ordersQuery.isFetching}
            className="flex items-center gap-2 rounded-lg border border-[#334155] bg-[#1E293B] px-3 py-2.5 text-xs font-medium text-slate-200 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${ordersQuery.isFetching ? "animate-spin" : ""}`} />{" "}
            Actualizează
          </button>
          <button
            type="button"
            onClick={exportSelection}
            disabled={orders.length === 0 || exporting}
            className="flex items-center gap-2 rounded-lg border border-[#334155] bg-[#1E293B] px-3 py-2.5 text-xs font-medium text-slate-200 disabled:opacity-40"
          >
            <Download className="h-4 w-4" /> {exporting ? "Se exportă…" : "Export CSV"}
          </button>
        </div>
      </div>

      {orderId && !selectedOrder && (orderDetail.isError || orderDetail.data === null) && (
        <p className="text-sm text-amber-200" role="alert">
          Comanda din notificare nu poate fi deschisă. Reîncarcă pagina sau verifică lista.
        </p>
      )}

      <nav className="min-w-0 space-y-2" aria-label="Secțiuni comenzi">
        <button
          type="button"
          aria-pressed={section === "all"}
          onClick={() => setSection("all")}
          className={tabClass}
        >
          Toate comenzile
          {sectionsQuery.isSuccess && <span className="ml-2 text-xs">{allCount}</span>}
        </button>
        <div className="flex min-w-0 gap-2 overflow-x-auto pb-1">
          {channelTabs.map((tab) => (
            <button
              key={tab.code}
              type="button"
              aria-pressed={section === tab.code}
              onClick={() => setSection(tab.code)}
              className={tabClass}
            >
              {tab.name}
              {sectionsQuery.isSuccess && <span className="ml-2 text-xs">{tab.count}</span>}
            </button>
          ))}
        </div>
      </nav>
      <button
        type="button"
        aria-pressed={attention}
        onClick={() => setAttention((a) => !a)}
        className="rounded border border-amber-400/40 px-3 py-2 text-sm text-amber-200"
      >
        {attention ? "✓ " : ""}Necesită atenție
      </button>
      {attention && <AttentionSettingsPanel />}
      {sectionsQuery.isError && (
        <p role="alert">Secțiunile pe platforme nu au putut fi încărcate.</p>
      )}
      <div className="glass-card rounded-xl p-3 md:p-4">
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <label className="relative flex-1">
              <span className="sr-only">Caută o comandă</span>
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                maxLength={160}
                type="search"
                placeholder="Caută client, număr sau produs..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className="w-full rounded-lg border border-[#334155] bg-[#0F172A] py-2.5 pl-10 pr-4 text-sm text-slate-200 placeholder:text-slate-500"
              />
            </label>
            <button
              type="button"
              onClick={() => setShowFilters((value) => !value)}
              className="rounded-lg border border-[#334155] bg-[#0F172A] p-2.5 text-slate-400 md:hidden"
              aria-label={showFilters ? "Ascunde filtrele" : "Arată filtrele"}
              aria-expanded={showFilters}
            >
              <Filter className="h-4 w-4" />
            </button>
          </div>
          <div
            className={`grid-cols-1 gap-2 md:grid md:grid-cols-2 xl:grid-cols-4 ${showFilters ? "grid" : "hidden"}`}
          >
            <select
              aria-label="Starea comenzii"
              value={selectedStatus}
              onChange={(event) => setSelectedStatus(event.target.value as typeof selectedStatus)}
              className={filterClass}
            >
              <option value="Toate">Toate statusurile</option>
              {ADMIN_ORDER_STATUSES.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
            <select
              aria-label="Platformă"
              value={section}
              onChange={(event) => setSection(event.target.value)}
              className={filterClass}
            >
              <option value="all">Toate platformele</option>
              {channelTabs.map((tab) => (
                <option key={tab.code} value={tab.code}>
                  {tab.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Produse"
              value={productId}
              onChange={(event) => setProductId(event.target.value)}
              className={filterClass}
            >
              <option value="">Toate produsele</option>
              {sectionsQuery.data?.products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </select>
            <label className="flex min-h-10 items-center gap-2 rounded-lg border border-slate-700 px-3 text-sm text-slate-200">
              <input
                type="checkbox"
                checked={personalized}
                onChange={(event) => setPersonalized(event.target.checked)}
                className="size-4 accent-violet-400"
              />
              Personalizate
            </label>
          </div>
        </div>
      </div>

      {ordersQuery.isError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
          Comenzile D1 nu au putut fi încărcate. Verifică autentificarea și configurarea Workerului.
        </div>
      )}

      {ordersQuery.isLoading ? (
        <div className="py-16 text-center text-sm text-slate-400">Se încarcă comenzile...</div>
      ) : (
        <div className="space-y-2 md:space-y-3">
          {orders.map((order) => (
            <button
              type="button"
              key={order.id}
              onClick={() => setSelectedOrder(order)}
              className="glass-card group w-full rounded-xl p-3 text-left transition-colors hover:border-purple-500/30 md:p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-medium text-white">{order.customer}</p>
                    <PlatformBadge platform={order.platform} />
                    {order.personalized && (
                      <span className="rounded bg-violet-400/15 px-1.5 py-0.5 text-[10px] text-violet-200">
                        Personalizată
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-[10px] text-slate-500 md:text-xs">
                    <span className="font-mono">{order.orderNumber}</span> · {order.products}
                  </p>
                </div>
                <div className="flex flex-shrink-0 items-center gap-3">
                  <div className="hidden text-right sm:block">
                    <p className="text-sm font-bold text-white">
                      {order.total.toLocaleString("ro-RO")} {order.currency}
                    </p>
                    <p className="text-[10px] text-slate-500">{order.date}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge status={order.status} />
                    {order.deliveryRefused && (
                      <span className="text-[10px] text-rose-300">Refuzată la primire</span>
                    )}
                  </div>
                  {!(order.channelCode === "emag" && order.id.startsWith("emag-")) &&
                    order.paymentMethod === "card" &&
                    order.paymentStatus !== "paid" &&
                    order.status !== "Anulată" && (
                      <span className="inline-flex rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-1 text-[10px] text-amber-200 md:text-xs">
                        Așteaptă plata
                      </span>
                    )}
                  <Eye className="hidden h-4 w-4 text-slate-600 group-hover:text-purple-400 md:block" />
                </div>
              </div>
              {order.attention?.length ? <AttentionReasons items={order.attention} /> : null}
            </button>
          ))}
        </div>
      )}

      {ordersQuery.isSuccess && orders.length === 0 && (
        <div className="py-16 text-center">
          <Package className="mx-auto mb-3 h-14 w-14 text-slate-700" />
          <p className="text-sm text-slate-400">Nu există comenzi pentru filtrul selectat.</p>
          <p className="mt-1 text-xs text-slate-500">Nu sunt afișate date demonstrative.</p>
        </div>
      )}

      {ordersQuery.hasNextPage && (
        <button
          className="rounded-lg border border-slate-600 px-4 py-2 text-white"
          disabled={ordersQuery.isFetchingNextPage}
          onClick={() => ordersQuery.fetchNextPage()}
        >
          Încarcă mai multe comenzi
        </button>
      )}
      <details
        className="glass-card rounded-xl p-4 text-slate-200"
        onToggle={(e) => setOperationsOpen(e.currentTarget.open)}
      >
        <summary className="cursor-pointer">Sincronizare și documente marketplace</summary>
        {operationsOpen && (
          <>
            <TrendyolOperations />
            <MarketplaceFiscalOperations />
          </>
        )}
      </details>

      {selectedOrder && (
        <OrderDetailPanel
          key={selectedOrder.id}
          order={selectedOrder}
          onClose={closeOrder}
          onWorkshopPhotoSaved={() => {
            void orderDetail.refetch();
          }}
          onUpdateStatus={async (status, confirmedCodAmountBani) => {
            await statusMutation.mutateAsync({
              order: selectedOrder,
              status,
              confirmedCodAmountBani,
            });
          }}
          onSamedayAwbRegistered={(result) => {
            queryClient.setQueryData(detailKey, {
              ...selectedOrder,
              ...result,
              shipmentProvider: SAMEDAY_EAWB_PROVIDER,
              shipmentStatus: "label_created",
            });
            void orderDetail.refetch();
            void ordersQuery.refetch();
            void queryClient.invalidateQueries({ queryKey: ["admin", "dispatch-notices"] });
          }}
          onAwbAction={async (mode) => {
            try {
              const action =
                mode === "reconcile" ? reconcileAwb : mode === "retry" ? retryAwb : issueAwb;
              const result = await action({
                data: { orderId: selectedOrder.id },
              });
              queryClient.setQueryData(detailKey, {
                ...selectedOrder,
                ...result,
                awbRequestStatus: "issued",
                shipmentProvider: "smartship",
                shipmentStatus: "label_created",
              });
              void orderDetail.refetch();
              await queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
              await queryClient.invalidateQueries({ queryKey: ["admin", "business-hub"] });
              await queryClient.invalidateQueries({ queryKey: ["admin", "dispatch-notices"] });
              toast.success(`AWB ${result.awb} a fost înregistrat.`);
            } catch (error) {
              closeOrder();
              await ordersQuery.refetch();
              toast.error("AWB-ul nu a fost confirmat", {
                description: error instanceof Error ? error.message : "Verifică la SmartShip.",
              });
            }
          }}
          onTrackingRefresh={async () => {
            if (!selectedOrder.shipmentId) return;
            try {
              const result = await refreshTracking({
                data: { shipmentId: selectedOrder.shipmentId },
              });
              queryClient.setQueryData(detailKey, {
                ...selectedOrder,
                status: result.orderState?.status ?? selectedOrder.status,
                fulfillmentStatus:
                  result.orderState?.fulfillmentStatus ?? selectedOrder.fulfillmentStatus,
                version: result.orderState?.version ?? selectedOrder.version,
                deliveryRefused: result.refused || selectedOrder.deliveryRefused,
                shipmentStatus: result.status,
                shipmentUpdatedAt: result.checkedAt,
              });
              await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
                queryClient.invalidateQueries({ queryKey: ["admin", "shipping-insights"] }),
                queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
                queryClient.invalidateQueries({ queryKey: ["admin", "order-trend"] }),
                queryClient.invalidateQueries({ queryKey: ["admin", "business-hub"] }),
              ]);
              toast.success("Trackingul AWB a fost actualizat.");
            } catch (error) {
              toast.error("Trackingul nu a putut fi actualizat", {
                description: error instanceof Error ? error.message : "Verifică la SmartShip.",
              });
            }
          }}
        />
      )}
      {showCreate && (
        <CreateOrderDialog
          products={productsQuery.data?.products ?? []}
          saving={createMutation.isPending}
          onClose={() => setShowCreate(false)}
          onCreate={(data) => createMutation.mutateAsync(data).then(() => undefined)}
        />
      )}
    </div>
  );
}
