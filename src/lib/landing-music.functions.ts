import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
export const getLandingMusic = createServerFn({ method: "GET" }).handler(async () => {
  const { readLandingMusic } = await import("@/server/api/landing-music");
  return readLandingMusic(env.DB);
});
