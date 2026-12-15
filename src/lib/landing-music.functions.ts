import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { readLandingMusic } from "@/server/api/landing-music";

export const getLandingMusic = createServerFn({ method: "GET" }).handler(() =>
  readLandingMusic(env.DB),
);
