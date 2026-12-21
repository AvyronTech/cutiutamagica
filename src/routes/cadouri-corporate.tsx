import { createFileRoute } from "@tanstack/react-router";
import { CorporatePage } from "@/features/corporate/CorporatePage";
import { corporateHead } from "@/features/corporate/seo";
export const Route = createFileRoute("/cadouri-corporate")({
  head: corporateHead,
  component: CorporatePage,
});
