import { useContext, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AdminAccessContext } from "@/admin/access-context";
import type { AdminVoteCandidate } from "@/lib/magic-vote";
const endpoint = "/api/v1/admin/magic-vote/notification";
export function VoteNotificationControls({
  candidate,
  refresh,
}: {
  candidate: AdminVoteCandidate;
  refresh: () => Promise<unknown>;
}) {
  const access = useContext(AdminAccessContext).includes("catalog.write");
  const [product, setProduct] = useState(""),
    [approved, setApproved] = useState(false),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState("");
  const products = useQuery({
    queryKey: ["vote-notification-products"],
    queryFn: async () => {
      const r = await fetch(endpoint);
      if (!r.ok) throw Error();
      return ((await r.json()) as { data: { id: string; name: string }[] }).data;
    },
    enabled: access && !candidate.activated_at,
  });
  async function act(action: "activate" | "send") {
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          candidateId: candidate.id,
          action,
          productId: product || undefined,
          approved: true,
        }),
      });
      const result = (await r.json()) as {
        error?: { message: string };
        data: { disabled?: boolean; sent?: number; review?: number };
      };
      if (!r.ok) throw Error(result.error?.message ?? "Operațiune indisponibilă.");
      setMsg(
        action === "activate"
          ? "Activare salvată. Expedierea necesită aprobare separată."
          : result.data.disabled
            ? "Trimiterea reală este dezactivată în acest mediu."
            : `${result.data.sent} trimise; ${result.data.review} de verificat.`,
      );
      setApproved(false);
      await refresh();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-3 border-t border-slate-700 pt-3 space-y-2 text-sm">
      <strong>
        {candidate.subscriptions ?? 0} înscrieri la notificare · {candidate.notifications_sent ?? 0}{" "}
        trimise
      </strong>
      <p className="text-xs text-slate-400">
        Înscrierile nu sunt voturi și nu sunt comenzi. {candidate.notifications_pending ?? 0} în
        așteptare · {candidate.notifications_review ?? 0} în curs / de verificat.
      </p>
      {candidate.activated_at ? (
        <p>Activat pentru produsul {candidate.notification_product_id}.</p>
      ) : (
        <label className="block">
          Produsul exact disponibil
          <select
            disabled={!access || busy}
            value={product}
            onChange={(e) => {
              setProduct(e.target.value);
              setApproved(false);
            }}
            className="block w-full rounded border border-slate-600 bg-slate-900 p-2"
          >
            <option value="">Selectează produsul</option>
            {products.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {access && (
        <>
          <label className="flex gap-2">
            <input
              type="checkbox"
              checked={approved}
              onChange={(e) => setApproved(e.target.checked)}
            />
            {candidate.activated_at
              ? "Aprob trimiterea notificărilor unice pentru produsul asociat."
              : "Confirm că produsul ales este exact această propunere."}
          </label>
          <button
            type="button"
            className="rounded border p-2 disabled:opacity-40"
            disabled={busy || !approved || (!candidate.activated_at && !product)}
            onClick={() => void act(candidate.activated_at ? "send" : "activate")}
          >
            {candidate.activated_at
              ? "Trimite lot aprobat (max. 20)"
              : "Activează notificarea modelului"}
          </button>
        </>
      )}
      <p role="status">{msg}</p>
    </div>
  );
}
