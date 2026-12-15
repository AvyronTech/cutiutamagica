import { createFileRoute } from "@tanstack/react-router";
import TrafficSources from "@/admin/pages/TrafficSources";

export const Route = createFileRoute("/_authenticated/admin/traffic-sources")({
  component: TrafficSources,
  head: () => ({ meta: [{ title: "Admin · Surse de trafic" }] }),
});
