import { createFileRoute, notFound } from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
import {
  JournalArticlePage,
  JournalNotFound,
} from "@/features/journal/components/JournalArticlePage";
import { getJournalPublicData } from "@/lib/journal-editorial.functions";
import { findJournalArticle } from "@/features/journal/logic";
import { journalArticleHead, journalFallbackHead } from "@/features/journal/seo";
import { journalProduct } from "@/features/journal/product";

export const Route = createFileRoute("/jurnal/$slug")({
  // Articolele publicate sunt încărcate server-side; ciornele rămân private.
  loader: async ({ params, context }) => {
    const data = await getJournalPublicData();
    const article = findJournalArticle("ro", params.slug, data.articles);
    if (!article) throw notFound();
    return { ...data, article, product: await journalProduct(article, context.queryClient) };
  },
  head: ({ loaderData }) => {
    const article = loaderData?.article;
    return article ? journalArticleHead(article, "ro") : journalFallbackHead("ro");
  },
  component: ArticleRoute,
  notFoundComponent: () => <JournalNotFound lang="ro" />,
  errorComponent: ArticleError,
});

function ArticleRoute() {
  const { article, product, articles, canEdit } = Route.useLoaderData();
  return article ? (
    <JournalArticlePage
      lang="ro"
      article={article}
      product={product}
      articles={articles}
      canEdit={canEdit}
    />
  ) : (
    <JournalNotFound lang="ro" />
  );
}

function ArticleError({ error }: ErrorComponentProps) {
  console.error(error);
  return <JournalNotFound lang="ro" />;
}
