import { createFileRoute } from "@tanstack/react-router";
import PersonalizationProcurement from "@/admin/pages/PersonalizationProcurement";

export const Route = createFileRoute("/_authenticated/admin/personalizations")({
  validateSearch: (search: Record<string, unknown>): { orderId?: string } => ({
    orderId:
      typeof search.orderId === "string" && /^[\w-]{1,100}$/.test(search.orderId)
        ? search.orderId
        : undefined,
  }),
  component: PersonalizationsPage,
  head: () => ({ meta: [{ title: "Admin · Cutiuțe Personalizate" }] }),
});

function PersonalizationsPage() {
  const { orderId } = Route.useSearch();
  return <PersonalizationProcurement key={orderId ?? "all"} orderId={orderId} />;
}
