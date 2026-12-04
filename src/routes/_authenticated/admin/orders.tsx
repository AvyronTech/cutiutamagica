import { createFileRoute } from "@tanstack/react-router";
import Orders from "@/admin/pages/Orders";

export const Route = createFileRoute("/_authenticated/admin/orders")({
  validateSearch: (search: Record<string, unknown>): { orderId?: string } => ({
    orderId:
      typeof search.orderId === "string" && /^[\w-]{1,100}$/.test(search.orderId)
        ? search.orderId
        : undefined,
  }),
  component: OrdersPage,
  head: () => ({ meta: [{ title: "Admin · Comenzi" }] }),
});

function OrdersPage() {
  const { orderId } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <Orders orderId={orderId} clearOrderLink={() => void navigate({ search: {}, replace: true })} />
  );
}
