import { createFileRoute } from "@tanstack/react-router";
import { CardsPage } from "@/features/magic/components/CardsPage";
import { MagicError, MagicUnavailable } from "@/features/magic/components/MagicShell";
import { magicHead } from "@/features/magic/seo";

export const Route = createFileRoute("/felicitari-personalizate")({
  head: () => magicHead("cards"),
  component: CardsPage,
  notFoundComponent: MagicUnavailable,
  errorComponent: ({ reset }) => <MagicError reset={reset} />,
});
