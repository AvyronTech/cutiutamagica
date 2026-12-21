import { createFileRoute } from "@tanstack/react-router";
import { JournalIndexPage } from "@/features/journal/components/JournalIndexPage";
import { journalIndexHead } from "@/features/journal/seo";

export const Route = createFileRoute("/en/journal/")({
  head: () => journalIndexHead("en"),
  component: () => <JournalIndexPage lang="en" />,
});
