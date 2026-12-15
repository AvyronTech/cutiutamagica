import { createFileRoute } from "@tanstack/react-router";
import SalesConnections from "@/admin/pages/SalesConnections";

export const Route = createFileRoute("/_authenticated/admin/platforms")({
  head: () => ({ meta: [{ title: "Admin · Canale de vânzare | Cutiuța Magică" }] }),
  component: SalesConnections,
});
