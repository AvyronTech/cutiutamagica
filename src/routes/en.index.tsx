import { createFileRoute } from "@tanstack/react-router";
import { EnglishStorePage, englishHead } from "@/components/site/EnglishStorePage";
export const Route = createFileRoute("/en/")({
  head: () => englishHead("/en"),
  component: () => <EnglishStorePage path="/en" />,
});
