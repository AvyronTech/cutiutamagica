import { createFileRoute } from "@tanstack/react-router";
import { LibraryPage } from "@/features/magic/components/LibraryPage";
import { MagicError, MagicUnavailable } from "@/features/magic/components/MagicShell";
import { magicHead } from "@/features/magic/seo";

export const Route = createFileRoute("/mesaje-si-urari")({
  head: () => magicHead("library"),
  component: LibraryPage,
  notFoundComponent: MagicUnavailable,
  errorComponent: ({ reset }) => <MagicError reset={reset} />,
});
