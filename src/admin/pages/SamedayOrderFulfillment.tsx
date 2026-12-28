import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { registerAdminSamedayAwb } from "@/lib/admin.functions";
import type { AdminOrder } from "@/lib/admin-contracts";
import { SAMEDAY_EAWB_URL } from "@/lib/sameday-eawb";

const fieldClass =
  "mt-1 w-full rounded-md border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white";

export function SamedayOrderFulfillment({
  order,
  onRegistered,
}: {
  order: AdminOrder;
  onRegistered: (result: { awb: string; trackingUrl: string }) => void;
}) {
  const register = useServerFn(registerAdminSamedayAwb);
  const [handover, setHandover] = useState<"easybox" | "courier">("easybox");
  const [busy, setBusy] = useState(false);
  const canRegister =
    ["Nouă", "Procesare"].includes(order.status) &&
    ((order.paymentMethod === "card" && order.paymentStatus === "paid") ||
      (order.paymentMethod === "cash_on_delivery" && order.paymentStatus === "unpaid"));
  const cashAtLocker = order.paymentMethod === "cash_on_delivery";
  const amount = new Intl.NumberFormat("ro-RO", {
    style: "currency",
    currency: order.currency,
  }).format(cashAtLocker ? order.total : 0);

  return (
    <div className="mt-3 space-y-3 rounded-lg border border-cyan-300/25 bg-cyan-300/5 p-3 text-xs text-slate-200">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
        <PackageCheck size={16} aria-hidden /> SAMEDAY · livrare la easybox
      </h3>
      <dl className="grid gap-2">
        <div>
          <dt className="text-slate-400">Destinație aleasă de client</dt>
          <dd className="font-medium">{order.lockerName || "Easybox salvat în comandă"}</dd>
          <dd>{[order.address, order.city, order.county].filter(Boolean).join(" · ")}</dd>
        </div>
        <div>
          <dt className="text-slate-400">Destinatar</dt>
          <dd>
            {[order.recipientName ?? order.customer, order.recipientPhone ?? order.phone]
              .filter(Boolean)
              .join(" · ")}
          </dd>
        </div>
        {order.email && (
          <div>
            <dt className="text-slate-400">E-mail de contact al comenzii</dt>
            <dd>{order.email}</dd>
          </div>
        )}
        <div>
          <dt className="text-slate-400">Ramburs de trecut pe AWB</dt>
          <dd className="font-semibold">
            {cashAtLocker
              ? `${amount} · Card la ridicare`
              : order.paymentMethod === "card"
                ? `${amount} · Plată online pe site`
                : "Metodă de plată neconfirmată"}
          </dd>
          {cashAtLocker && (
            <dd className="text-slate-400">
              Suma include transportul facturat clientului. Costul ofertei curierului se urmărește
              separat.
            </dd>
          )}
        </div>
      </dl>
      {order.samedayPhoneReview && (
        <p role="status" className="rounded-md border border-amber-300/30 p-2 text-amber-200">
          Numărul destinatarului din comandă este confirmat. Verifică actualizarea lui pe AWB în
          SAMEDAY înainte de transmiterea PIN-ului.
        </p>
      )}
      {order.awbRequestStatus && !order.awb ? (
        <p>Verifică întâi cererea SmartShip inițiată anterior, ca să eviți un AWB duplicat.</p>
      ) : order.awb ? (
        <p>
          AWB înregistrat. Actualizează trackingul pentru confirmarea preluării și livrării prin
          API, când accesul este activ. Încasarea rambursului se verifică separat în portal.
        </p>
      ) : canRegister ? (
        <>
          <p>
            În eAWB păstrează destinația salvată mai sus. Folosește referința{" "}
            <strong>{order.orderNumber}</strong>.
          </p>
          <a
            href={SAMEDAY_EAWB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-cyan-300/30 px-3 font-semibold text-cyan-200"
          >
            Deschide SAMEDAY eAWB <ExternalLink size={14} aria-hidden />
          </a>
          <form
            className="grid gap-2.5"
            onSubmit={async (event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              if (data.get("verifiedRouteAndAmount") !== "on" || busy) return;
              setBusy(true);
              try {
                const result = await register({
                  data: {
                    orderId: order.id,
                    awb: String(data.get("awb") ?? ""),
                    handover,
                    originLocker: String(data.get("originLocker") ?? ""),
                    verifiedRouteAndAmount: true,
                  },
                });
                onRegistered(result);
                toast.success("AWB-ul SAMEDAY a fost salvat.");
              } catch (error) {
                toast.error(
                  error instanceof Error ? error.message : "AWB-ul nu a putut fi salvat.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Predarea coletului
              <select
                className={fieldClass}
                value={handover}
                onChange={(event) =>
                  setHandover(event.target.value === "courier" ? "courier" : "easybox")
                }
              >
                <option value="easybox">easybox → easybox</option>
                <option value="courier">Curier → easybox</option>
              </select>
            </label>
            <p className="text-slate-300">
              {handover === "easybox"
                ? "Poți aloca un loc din pachet în registrul de costuri după confirmarea SAMEDAY."
                : "Tarif separat conform documentului SAMEDAY. Nu consumă un loc din pachet."}
            </p>
            {handover === "easybox" && (
              <label>
                Lockerul de predare
                <input
                  name="originLocker"
                  className={fieldClass}
                  minLength={2}
                  maxLength={200}
                  required
                />
              </label>
            )}
            <label>
              AWB din eAWB
              <input
                name="awb"
                className={fieldClass}
                minLength={5}
                maxLength={40}
                autoCapitalize="characters"
                required
              />
            </label>
            <label className="flex items-start gap-2">
              <input
                key={handover}
                type="checkbox"
                name="verifiedRouteAndAmount"
                className="mt-0.5"
                required
              />
              <span>
                Am verificat{" "}
                {handover === "easybox" ? "predarea la easybox" : "preluarea de către curier"},
                lockerul destinatarului, numărul de telefon și rambursul exact de {amount} din eAWB.
              </span>
            </label>
            <button
              type="submit"
              disabled={busy}
              className="min-h-10 rounded-lg bg-cyan-300 px-3 font-semibold text-slate-950 disabled:opacity-50"
            >
              {busy ? "Se salvează…" : "Salvează AWB-ul SAMEDAY"}
            </button>
          </form>
        </>
      ) : (
        <p>
          {order.paymentMethod === "card" && order.paymentStatus !== "paid"
            ? "Pregătește expedierea după confirmarea plății online."
            : "Verifică statusul comenzii și al plății înainte de expediere."}
        </p>
      )}
    </div>
  );
}
