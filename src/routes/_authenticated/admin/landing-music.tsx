import { createFileRoute } from "@tanstack/react-router";
import LandingMusic from "@/admin/pages/LandingMusic";

export const Route = createFileRoute("/_authenticated/admin/landing-music")({
  component: LandingMusic,
  head: () => ({ meta: [{ title: "Admin · Melodii fundal" }] }),
});
