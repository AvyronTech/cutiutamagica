import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PackageSearch } from "lucide-react";
import { toAdminOrderStatus } from "@/lib/order-status";
import "@/styles/gift-vote.css";
export const Route = createFileRoute("/urmareste-comanda/$token")({
  component: OrderTracking,
  head: () => ({
    meta: [
      { title: "Urmărește comanda | Cutiuța Magică" },
      { name: "description", content: "Evoluția comenzii tale, prin link personal securizat." },
      { name: "robots", content: "noindex, nofollow, noarchive" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
});
type Tracking = {
  number: string;
  placedAt: string;
  status: string;
  fulfillment: string;
  trackingUrl: string | null;
  awb?: string | null;
  items: { product_name: string; quantity: number }[];
};
function OrderTracking() {
  const { token } = Route.useParams();
  const query = useQuery({
    queryKey: ["order-tracking", token],
    gcTime: 0,
    retry: false,
    queryFn: async () => {
      const r = await fetch("/api/v1/order-tracking/" + encodeURIComponent(token), {
        cache: "no-store",
        referrerPolicy: "no-referrer",
      });
      if (!r.ok) throw Error();
      return ((await r.json()) as { data: Tracking }).data;
    },
  });
  const order = query.data;
  return (
    <main className="gift-digital">
      <article>
        <PackageSearch size={28} />
        <p>Cutiuța Magică</p>
        <h1>O melodie în drum spre tine.</h1>
        {order ? (
          <>
            <h2>{order.number}</h2>
            <p role="status">
              {toAdminOrderStatus({
                orderStatus: order.status,
                fulfillmentStatus: order.fulfillment,
              })}
            </p>
            <ul>
              {order.items.map((item, i) => (
                <li key={i}>
                  {item.quantity} × {item.product_name}
                </li>
              ))}
            </ul>
            {order.awb && (
              <p>
                AWB SAMEDAY <strong>{order.awb}</strong>
              </p>
            )}
            {order.trackingUrl && (
              <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer">
                Urmărește coletul la curier
              </a>
            )}
            <p>
              <small>Link personal, valabil 180 de zile de la comandă. Nu îl distribui.</small>
            </p>
          </>
        ) : (
          <p role="status">
            {query.isPending
              ? "Verificăm comanda…"
              : "Acest link nu este disponibil sau a expirat. Ne poți contacta pentru ajutor."}
          </p>
        )}
        <Link to="/" hash="contact">
          Contactează atelierul
        </Link>
      </article>
    </main>
  );
}
