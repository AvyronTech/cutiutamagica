// Node-only development adapter. vite.config.ts never aliases this in a build.
import { getPlatformProxy } from "wrangler";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";

const configPath = resolve("scripts/preview/wrangler.jsonc");
const statePath = resolve("/tmp/cutiuta-magica-editor-state");
const marker = resolve(statePath, "catalog-ready-v1");
// Generated ProcessEnv describes production literals, not this isolated subprocess.
const localProcessEnv = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  WRANGLER_SEND_METRICS: "false",
  APP_ENV: "local",
  PUBLIC_SITE_URL: "http://localhost:8080",
  ADMIN_HOSTNAME: "localhost",
  ADMIN_HOST_MODE: "compatible",
  ADMIN_ACCESS_MODE: "off",
  ALLOW_LEGACY_AI_RUNNER: "false",
} as unknown as NodeJS.ProcessEnv;

if (!existsSync(marker)) {
  const cli = resolve("node_modules/wrangler/bin/wrangler.js");
  const args = ["--config", configPath, "--local", "--persist-to", statePath];
  // Only checked-in catalog data. No accounts, orders, secrets or remote writes.
  execFileSync("node", [cli, "d1", "migrations", "apply", "DB", ...args], {
    stdio: "pipe",
    maxBuffer: 16 * 1024 * 1024,
    env: localProcessEnv,
  });
  for (const name of [
    "0001_music_boxes",
    "0002_vinted_catalog",
    "0003_vinted_prices",
    "0004_extra_magic",
    "0004_storefront_content",
    "0005_current_melody_display",
  ]) {
    execFileSync(
      "node",
      [cli, "d1", "execute", "DB", ...args, "--file", resolve(`cloudflare/d1/seed/${name}.sql`)],
      {
        stdio: "pipe",
        maxBuffer: 16 * 1024 * 1024,
        env: localProcessEnv,
      },
    );
  }
  mkdirSync(statePath, { recursive: true });
  writeFileSync(marker, "Local catalog initialized; no production data.\n");
}

const platform = await getPlatformProxy<Env>({
  configPath,
  persist: { path: resolve(statePath, "v3") },
  remoteBindings: false,
  envFiles: [],
});
export const env = platform.env;
if (String(env.APP_ENV) !== "local") throw new Error("Editor bindings must be local.");
// Development metrics must never leave the editor or create an external binding.
Object.assign(env, { ANALYTICS: { writeDataPoint() {} } });
// Wrangler's Node proxy has an older ExecutionContext type. The store uses only waitUntil.
export const ctx = platform.ctx as unknown as ExecutionContext;
