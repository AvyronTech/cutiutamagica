import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";

export const getPublicMagicVote = createServerFn({ method: "GET" }).handler(async () => {
  const { readPublicVoteCandidates } = await import("@/server/api/magic-vote");
  return readPublicVoteCandidates(env.DB);
});
