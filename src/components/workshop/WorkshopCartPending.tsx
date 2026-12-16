import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { storeText } from "@/i18n/storefront";
import { reviewApi, type Reviewer } from "@/lib/reviews";
import { storefrontRequest } from "@/lib/storefront-request";
import { fetchWorkshopDraft, workshopDraftKey, workshopDraftPath } from "@/lib/workshop-draft";
import "./workshop-cart.css";

export function WorkshopCartPending({ onOpen }: { onOpen?: () => void }) {
  const client = useQueryClient();
  const account = useQuery({
    queryKey: ["reviewer"],
    queryFn: () => reviewApi<Reviewer | null>("/api/v1/reviewer"),
    retry: false,
    staleTime: 30_000,
  });
  const key = workshopDraftKey(account.data?.id);
  const draft = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => fetchWorkshopDraft(signal),
    enabled: Boolean(account.data?.id),
    staleTime: 15_000,
  });
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");
  if (!draft.data?.cartPending || !account.data) return null;
  const { revision } = draft.data;

  async function remove() {
    setRemoving(true);
    setError("");
    try {
      const response = await storefrontRequest(workshopDraftPath, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ revision }),
      });
      if (!response.ok) throw new Error();
      client.setQueryData(key, (current: typeof draft.data) =>
        current?.revision === revision ? { ...current, cartPending: false } : current,
      );
    } catch {
      setError("Personalizarea nu a putut fi eliminată din coș. Încearcă din nou.");
    } finally {
      void client.invalidateQueries({ queryKey: key });
      setRemoving(false);
    }
  }

  return (
    <section className="work-cart-pending">
      <strong>{storeText("Personalizare în lucru")}</strong>
      <p>{storeText("Completează detaliile pentru a putea comanda cutiuța.")}</p>
      <div className="work-cart-pending__actions">
        <Link to="/personalizeaza" search={{ resume: true }} onClick={onOpen}>
          {storeText("Continuă personalizarea")}
        </Link>
        <button type="button" disabled={removing} onClick={() => void remove()}>
          {storeText("Elimină din coș")}
        </button>
      </div>
      {error && <p role="status">{storeText(error)}</p>}
    </section>
  );
}
