import { createServerFn } from "@tanstack/react-start";
import { env } from "cloudflare:workers";
import { publicProductAudio } from "@/server/api/product-experience";

export const getVerifiedMelodyAudio = createServerFn({ method: "GET" }).handler(async () =>
  publicProductAudio(env),
);
