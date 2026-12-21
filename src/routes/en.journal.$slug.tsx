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

export const Route = createFileRoute("/en/journal/$slug")({
  // Articolele publicate sunt încărcate server-side; ciornele rămân private.
  loader: async ({ params, context }) => {
    const data = await getJournalPublicData();
    const article = findJournalArticle("en", params.slug, data.articles);
    if (!article) throw notFound();
    return { ...data, article, product: await journalProduct(article, context.queryClient) };
  },
  head: ({ loaderData }) => {
    const article = loaderData?.article;
    return article ? journalArticleHead(article, "en") : journalFallbackHead("en");
  },
  component: ArticleRoute,
  notFoundComponent: () => <JournalNotFound lang="en" />,
  errorComponent: ArticleError,
});

function ArticleRoute() {
  const { article, product, articles, canEdit } = Route.useLoaderData();
  return article ? (
    <JournalArticlePage
      lang="en"
      article={article}
      product={product}
      articles={articles}
      canEdit={canEdit}
    />
  ) : (
    <JournalNotFound lang="en" />
  );
}

function ArticleError({ error }: ErrorComponentProps) {
  console.error(error);
  return <JournalNotFound lang="en" />;
}
