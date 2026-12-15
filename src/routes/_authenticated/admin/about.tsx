import { createFileRoute } from "@tanstack/react-router";
import { AboutSceneSettings } from "@/admin/pages/AboutSceneSettings";

export const Route = createFileRoute("/_authenticated/admin/about")({
  component: AboutSceneSettings,
  head: () => ({
    meta: [{ title: "Despre Cutiuță · Admin", name: "robots", content: "noindex, nofollow" }],
  }),
});
