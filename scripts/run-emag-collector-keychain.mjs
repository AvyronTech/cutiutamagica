#!/usr/bin/env node
// Optional macOS launcher: credentials stay in Keychain, never in the LaunchAgent plist.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { join } from "node:path";
if (process.platform !== "darwin") throw new Error("This secure launcher requires macOS Keychain.");
function secret(service) {
  return execFileSync("/usr/bin/security", ["find-generic-password", "-s", service, "-w"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}
try {
  const credentials = secret("eu.cutiutamagica.emag.api");
  const signingKey = secret("eu.cutiutamagica.emag.collector");
  execFileSync(
    process.execPath,
    [fileURLToPath(new URL("./emag-collector.mjs", import.meta.url))],
    {
      env: {
        ...process.env,
        EMAG_API_CREDENTIALS: credentials,
        EMAG_COLLECTOR_SECRET: signingKey,
        EMAG_COLLECTOR_STATE_FILE: join(
          homedir(),
          "Library",
          "Application Support",
          "CutiutaMagica",
          "emag-collector-cursor.json",
        ),
      },
      stdio: ["ignore", "inherit", "pipe"],
      timeout: 600000,
    },
  );
} catch {
  console.error(
    "Colector eMAG oprit. Verifică accesul Keychain, IP-ul autorizat și ultima execuție din dashboard. Nu se modifică automat autorizările.",
  );
  process.exitCode = 1;
}
