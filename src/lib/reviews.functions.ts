import { createServerFn } from "@tanstack/react-start";
import { env } from "cloudflare:workers";
import { z } from "zod";
export const getPublicReviews = createServerFn({ method: "GET" })
  .validator(
    z.object({
      slug: z
        .string()
        .regex(/^[a-z0-9-]{1,128}$/)
        .nullable(),
    }),
  )
  .handler(async ({ data }) => {
    const { listReviews } = await import("@/server/api/reviews");
    return listReviews(env, data.slug);
  });

export const getPublicReviewRatings = createServerFn({ method: "GET" }).handler(async () => {
  const { listPublicReviewRatings } = await import("@/server/api/reviews");
  return listPublicReviewRatings(env);
});
