import { createFileRoute } from "@tanstack/react-router";
import { ArchivePage } from "@/features/collection-archive/ArchivePage";
import { archiveHead } from "@/features/collection-archive/seo";

export const Route = createFileRoute("/arhiva-colectiilor")({
  head: archiveHead,
  component: ArchivePage,
});
