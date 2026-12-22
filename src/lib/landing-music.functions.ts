import { guardPublicSnapshot } from "./error-capture";
import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
export const getLandingMusic = createServerFn({ method: "GET" }).handler(() =>
  guardPublicSnapshot(async () => {
    const { readLandingMusic } = await import("@/server/services/public-landing-music");
    return readLandingMusic(env.DB);
  }),
);
