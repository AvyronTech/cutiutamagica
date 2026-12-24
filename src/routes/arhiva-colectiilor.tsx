import { createFileRoute } from "@tanstack/react-router";
import { ArchivePage } from "@/features/collection-archive/ArchivePage";
import { archiveHead } from "@/features/collection-archive/seo";
import { archiveHarryPotterSlug } from "@/features/collection-archive/model";
import { getVerifiedMelodyAudio } from "@/lib/melody-catalog.functions";

export const Route = createFileRoute("/arhiva-colectiilor")({
  head: archiveHead,
  loader: async () => {
    const audio = await getVerifiedMelodyAudio().catch(() => []);
    return { archiveAudio: audio.filter((entry) => entry.slug === archiveHarryPotterSlug) };
  },
  component: CollectionArchiveRoute,
});

function CollectionArchiveRoute() {
  const { archiveAudio } = Route.useLoaderData();
  return <ArchivePage archiveAudio={archiveAudio} />;
}
