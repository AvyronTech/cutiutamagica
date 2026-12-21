import { createFileRoute } from "@tanstack/react-router";
import StorefrontExperiences from "@/admin/pages/StorefrontExperiences";

export const Route = createFileRoute("/_authenticated/admin/experiences")({
  component: StorefrontExperiences,
  head: () => ({
    meta: [{ title: "Pagini și experiențe · Admin", name: "robots", content: "noindex, nofollow" }],
  }),
});
