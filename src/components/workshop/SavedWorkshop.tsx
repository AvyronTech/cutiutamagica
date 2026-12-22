import { storeText } from "@/i18n/storefront";
import { useDisplayMoney } from "@/store/store-preferences-context";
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
      <summary>{storeText("Configurațiile mele de atelier")}</summary>
      <Link to="/personalizeaza">{storeText("Deschide atelierul")}</Link>
      {query.isError ? (
        <p role="alert">{storeText("Configurațiile nu au putut fi încărcate.")}</p>
      ) : query.data?.length === 0 ? (
        <p>{storeText("Nu ai configurații confirmate.")}</p>
      ) : null}
      {query.data?.map((s) => (
        <div key={s.id}>
          <strong>
            {s.finish} · {s.melody}
          </strong>{" "}
          · {money(s.total)}{" "}
          <button
            onClick={async () => {
              const r = await fetch("/api/v1/workshop/configurations/" + s.id + "/availability");
              if (!r.ok) {
                status(storeText("Configurația nu mai este disponibilă integral."));
                return;
              }
              addWorkshop(s.id, s.slug, s.total);
              status(storeText("Configurația a fost adăugată în coș."));
            }}
          >
            {storeText("Adaugă din nou în coș")}
          </button>
        </div>
      ))}
      <p role="status">{storeText(message)}</p>
    </details>
  );
}
