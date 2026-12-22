import { guardPublicSnapshot } from "./error-capture";
import { createServerFn } from "@tanstack/react-start";
import { env } from "cloudflare:workers";
import { z } from "zod";
import { reviewScope } from "./reviews";
export const getPublicReviews = createServerFn({ method: "GET" })
  .validator(
    z.object({
      scope: reviewScope.optional(),
      slug: z
        .string()
        .regex(/^[a-z0-9-]{1,128}$/)
        .nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const { listReviews } = await import("@/server/services/public-reviews");
    return listReviews(env, data.slug, 0, 20, data.scope);
  });

export const getPublicReviewRatings = createServerFn({ method: "GET" }).handler(() =>
  guardPublicSnapshot(async () => {
    const { listPublicReviewRatings } = await import("@/server/services/public-reviews");
    return listPublicReviewRatings(env);
  }),
);
