import { useDisplayMoney } from "@/store/store-preferences-context";
import { isWorkshopOrderingEnabled, workshopComingSoon } from "@/lib/workshop-availability";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useShop } from "@/store/shop";
import { useState } from "react";
export function SavedWorkshop({ account }: { account: string }) {
  const money = useDisplayMoney();
  const { addWorkshop } = useShop(),
    [message, status] = useState("");
  const query = useQuery({
    queryKey: ["workshop-saved", account],
    queryFn: async () => {
      const r = await fetch("/api/v1/workshop/configurations");
      if (!r.ok) throw Error();
      return (
        (await r.json()) as {
          data: { id: string; slug: string; melody: string; finish: string; total: number }[];
        }
      ).data;
    },
  });
  return (
    <details className="customer-requests">
      <summary>Configurațiile mele de atelier</summary>
      <Link to="/personalizeaza">Deschide atelierul</Link>
      {query.isError ? (
        <p role="alert">Configurațiile nu au putut fi încărcate.</p>
      ) : query.data?.length === 0 ? (
        <p>Nu ai configurații confirmate.</p>
      ) : null}
      {!isWorkshopOrderingEnabled() && <p role="note">{workshopComingSoon}</p>}
      {query.data?.map((s) => (
        <div key={s.id}>
          <strong>
            {s.finish} · {s.melody}
          </strong>{" "}
          · {money(s.total)}{" "}
          <button
            disabled={!isWorkshopOrderingEnabled()}
            onClick={async () => {
              if (!isWorkshopOrderingEnabled()) {
                status(workshopComingSoon);
                return;
              }
              const r = await fetch("/api/v1/workshop/configurations/" + s.id + "/availability");
              if (!r.ok) {
                status("Configurația nu mai este disponibilă integral.");
                return;
              }
              addWorkshop(s.id, s.slug, s.total);
              status("Configurația a fost adăugată în coș.");
            }}
          >
            {isWorkshopOrderingEnabled() ? "Adaugă din nou în coș" : "Comandă · În curând"}
          </button>
        </div>
      ))}
      <p role="status">{message}</p>
    </details>
  );
}
