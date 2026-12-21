import { storeText, isEnglishStore } from "@/i18n/storefront";
import { storefrontRequest } from "@/lib/storefront-request";
import { PHONE_TEL } from "@/lib/whatsapp";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Copy, LockKeyhole, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  paymentStorageKey,
  openSecureCheckout,
  secureCheckoutUrl,
  type PendingPayment,
} from "@/lib/checkout-client";
import type { PaymentStatus } from "@/lib/checkout-settings";
export function PaymentRecovery({
  pending,
  onPaid,
  onDismiss,
}: {
  pending: PendingPayment;
  onPaid: (status: PaymentStatus) => void;
  onDismiss: () => void;
}) {
  const [status, setStatus] = useState<PaymentStatus | null>(null),
    [error, setError] = useState(false),
    [busy, setBusy] = useState(false),
    [refresh, setRefresh] = useState(0);
  const notified = useRef(false),
    onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined,
      count = 0;
    async function check() {
      if (document.hidden) {
        timer = setTimeout(check, 3000);
        return;
      }
      try {
        const response = await storefrontRequest("/api/v1/payments/status", {
          method: "POST",
          credentials: "same-origin",
          signal: controller.signal,
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            orderId: pending.order.orderId,
            publicToken: pending.order.publicToken,
          }),
        });
        const result = (await response.json()) as { data?: PaymentStatus };
        if (!response.ok || !result.data) throw new Error("status");
        if (controller.signal.aborted) return;
        setStatus(result.data);
        setError(false);
        if (result.data.status === "paid" && !notified.current) {
          notified.current = true;
          onPaidRef.current(result.data);
        }
        if (result.data.status === "pending" && ++count < 10) timer = setTimeout(check, 3000);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void check();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [pending.order.orderId, pending.order.publicToken, refresh]);
  async function resume() {
    setBusy(true);
    try {
      sessionStorage.setItem(paymentStorageKey(pending), JSON.stringify(pending));
      await openSecureCheckout(pending.order);
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  }
  async function copyPaymentLink() {
    setBusy(true);
    try {
      const url = await secureCheckoutUrl(pending.order);
      await navigator.clipboard.writeText(url);
      toast.success(
        "Linkul de plată a fost copiat. Este valabil cât timp sesiunea de plată este activă.",
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Linkul nu a putut fi copiat.");
    } finally {
      setBusy(false);
    }
  }
  async function changeMethod() {
    setBusy(true);
    try {
      const response = await storefrontRequest("/api/v1/payments/abandon", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          orderId: pending.order.orderId,
          publicToken: pending.order.publicToken,
        }),
      });
      if (!response.ok)
        throw new Error(
          "Plata poate fi în curs de confirmare. Verifică starea ei înainte de a alege altă metodă.",
        );
      onDismiss();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Nu am putut schimba metoda de plată.");
      setRefresh((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }
  const paid = status?.status === "paid";
  const isGift = pending.source === "gift_direct";
  const Heading = isGift ? "h2" : "h1";
  return (
    <section className="mx-auto max-w-xl px-4 py-20 text-center">
      <div className="wood-grain mx-auto grid h-16 w-16 place-items-center rounded-full text-[color:var(--gold)]">
        {paid ? <Check className="h-8 w-8" /> : <LockKeyhole className="h-7 w-7" />}
      </div>
      <div role="status" aria-live="polite">
        <Heading className="font-display mt-6 text-4xl">
          {paid
            ? storeText("Plata a fost confirmată")
            : status?.status === "cancelled"
              ? storeText("Comanda a fost anulată")
              : status?.status === "refunded"
                ? storeText("Plata a fost restituită")
                : storeText("Așteptăm confirmarea plății")}
        </Heading>
        <p className="mt-3 text-muted-foreground">
          {paid
            ? storeText("Mulțumim! Pregătim următorul pas al poveștii tale.")
            : status?.status === "cancelled" || status?.status === "refunded"
              ? storeText("Ne poți contacta dacă ai nevoie de ajutor.")
              : isGift
                ? storeText(
                    "Comanda se confirmă după încasarea plății. Poți relua plata cu cardul sau anula sesiunea dacă este încă deschisă.",
                  )
                : storeText(
                    "Comanda se confirmă numai după încasarea plății. Poți relua plata sau, dacă sesiunea este încă deschisă, poți alege o altă metodă.",
                  )}
        </p>
        <p className="mt-5 text-sm">
          {storeText("Comanda")} <strong>{status?.orderNumber ?? pending.order.orderNumber}</strong>
        </p>
        <p className="font-display mt-2 text-3xl">
          {new Intl.NumberFormat(isEnglishStore() ? "en-GB" : "ro-RO", {
            style: "currency",
            currency: status?.currency ?? pending.order.currency,
          }).format(status?.total ?? pending.order.total)}
        </p>
        {error && (
          <p className="mt-4 text-sm text-amber-700 dark:text-amber-200">
            {storeText(
              "Confirmarea întârzie. Verifică din nou în câteva momente; nu este nevoie să creezi o altă comandă.",
            )}
          </p>
        )}
      </div>
      {status?.canResume && !error && (
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <button
            disabled={busy}
            onClick={() => void resume()}
            className="wood-grain min-h-12 rounded-xl px-5 py-3 text-[color:var(--cream)] disabled:opacity-50"
          >
            {busy ? storeText("Te rugăm să aștepți…") : storeText("Reia plata securizată")}
          </button>
          <button
            disabled={busy}
            onClick={() => void copyPaymentLink()}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 py-3 text-sm font-medium disabled:opacity-50"
          >
            <Copy size={16} aria-hidden /> {storeText("Copiază linkul de plată")}
          </button>
        </div>
      )}
      {status?.canChangeMethod && !error && (
        <button
          disabled={busy}
          onClick={() => void changeMethod()}
          className="mt-4 min-h-11 rounded-full border border-border bg-card px-5 text-sm font-medium disabled:opacity-50"
        >
          {pending.source === "gift_direct"
            ? storeText("Anulează sesiunea de plată")
            : storeText("Alege altă metodă de plată")}
        </button>
      )}
      {!paid && (
        <button
          onClick={() => setRefresh((n) => n + 1)}
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-5 text-sm"
        >
          <RefreshCw className="h-4 w-4" />
          {storeText("Verifică starea plății")}
        </button>
      )}
      {(status?.status === "cancelled" || status?.status === "refunded") && (
        <button
          onClick={onDismiss}
          className="mt-5 rounded-full border border-border px-5 py-3 text-sm"
        >
          {storeText(isGift ? "Înapoi la cadou" : "Înapoi la coș")}
        </button>
      )}
      <div className="mt-7 flex justify-center gap-6 text-sm">
        <Link to="/produse" className="underline">
          {storeText("Descoperă cutiuțele")}
        </Link>
        <a href={`tel:${PHONE_TEL}`} className="underline">
          {storeText("Ai nevoie de ajutor?")}
        </a>
      </div>
    </section>
  );
}
