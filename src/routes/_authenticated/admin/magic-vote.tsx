import { createFileRoute } from "@tanstack/react-router";
import { MagicVotePanel } from "@/admin/pages/MagicVotePanel";

export const Route = createFileRoute("/_authenticated/admin/magic-vote")({
  component: MagicVotePanel,
  head: () => ({
    meta: [
      { title: "Vot Cutiuța Următoare · Admin", name: "robots", content: "noindex, nofollow" },
    ],
  }),
});
