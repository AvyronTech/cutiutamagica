import { isEnglishStore, loadStoreMessages } from "./i18n/storefront";
import { languagePair } from "./lib/store-languages";
import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = async () => {
  const english = isEnglishStore();
  await loadStoreMessages();
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    rewrite: {
      input: ({ url }) => {
        const pair = languagePair(url.pathname);
        if (pair) url.pathname = pair.ro;
        return url;
      },
      output: ({ url }) => {
        const pair = languagePair(url.pathname);
        if (english && pair) url.pathname = pair.en;
        return url;
      },
    },
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadDelay: 70,
    defaultPreloadStaleTime: 10_000,
  });

  return router;
};
