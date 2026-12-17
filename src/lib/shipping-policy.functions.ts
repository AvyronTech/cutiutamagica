import type { QueryClient } from "@tanstack/react-query";
import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { readPublicShippingPolicy } from "@/server/services/public-shipping-policy";

export const getPublicShippingPolicy = createServerFn({ method: "GET" }).handler(() =>
  readPublicShippingPolicy(env.DB),
);

export function loadPublicShippingPolicy(client: QueryClient) {
  return client.fetchQuery({
    queryKey: ["public-shipping-policy"],
    queryFn: () => getPublicShippingPolicy(),
    staleTime: 30_000,
  });
}
