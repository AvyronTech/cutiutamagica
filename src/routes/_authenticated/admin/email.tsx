import { createFileRoute } from "@tanstack/react-router";
import EmailHub from "@/admin/pages/EmailHub";

export const Route = createFileRoute("/_authenticated/admin/email")({
  component: EmailHub,
  head: () => ({ meta: [{ title: "Admin · E-mail și rapoarte | Cutiuța Magică" }] }),
});
