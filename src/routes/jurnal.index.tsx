import { getJournalPublicData } from "@/lib/journal-editorial.functions";
import { createFileRoute } from "@tanstack/react-router";
import { JournalIndexPage } from "@/features/journal/components/JournalIndexPage";
import { journalIndexHead } from "@/features/journal/seo";

export const Route = createFileRoute("/jurnal/")({
  loader: () => getJournalPublicData(),
  head: ({ loaderData }) => journalIndexHead("ro", loaderData?.articles),
  component: JournalIndexRoute,
});

function JournalIndexRoute() {
  const data = Route.useLoaderData();
  return <JournalIndexPage lang="ro" {...data} />;
}
