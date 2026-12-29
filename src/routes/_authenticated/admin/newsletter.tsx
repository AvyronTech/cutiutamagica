import { createFileRoute } from "@tanstack/react-router";
import Newsletter from "@/admin/pages/Newsletter";
export const Route = createFileRoute("/_authenticated/admin/newsletter")({
  head: () => ({ meta: [{ title: "Admin · Newsletter | Cutiuța Magică" }] }),
  component: Newsletter,
});
