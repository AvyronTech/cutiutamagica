import { createFileRoute, notFound } from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
import {
  JournalArticlePage,
  JournalNotFound,
} from "@/features/journal/components/JournalArticlePage";
import { findJournalArticle, journalArticleById } from "@/features/journal/logic";
import { journalArticleHead, journalFallbackHead } from "@/features/journal/seo";
import { journalProduct } from "@/features/journal/product";

export const Route = createFileRoute("/jurnal/$slug")({
  // Textul editorial rămâne static; produsul se preia din catalogul public actual.
  loader: async ({ params, context }) => {
    const article = findJournalArticle("ro", params.slug);
    if (!article) throw notFound();
    return { id: article.id, product: await journalProduct(article, context.queryClient) };
  },
  head: ({ loaderData }) => {
    const article = loaderData && journalArticleById(loaderData.id);
    return article ? journalArticleHead(article, "ro") : journalFallbackHead("ro");
  },
  component: ArticleRoute,
  notFoundComponent: () => <JournalNotFound lang="ro" />,
  errorComponent: ArticleError,
});

function ArticleRoute() {
  const { id, product } = Route.useLoaderData();
  const article = journalArticleById(id);
  return article ? (
    <JournalArticlePage lang="ro" article={article} product={product} />
  ) : (
    <JournalNotFound lang="ro" />
  );
}

function ArticleError({ error }: ErrorComponentProps) {
  console.error(error);
  return <JournalNotFound lang="ro" />;
}
