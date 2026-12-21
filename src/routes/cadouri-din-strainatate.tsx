import { createFileRoute } from "@tanstack/react-router";
import { DiasporaPage } from "@/features/gift-abroad/DiasporaPage";
import { diasporaHead } from "@/features/gift-abroad/seo";
export const Route = createFileRoute("/cadouri-din-strainatate")({
  head: diasporaHead,
  component: DiasporaPage,
});
