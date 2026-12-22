import { guardPublicSnapshot } from "./error-capture";
import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";

export const getPublicMagicVote = createServerFn({ method: "GET" }).handler(() =>
  guardPublicSnapshot(async () => {
    const { readPublicVoteCandidates } = await import("@/server/services/public-vote-candidates");
    return readPublicVoteCandidates(env.DB);
  }),
);
