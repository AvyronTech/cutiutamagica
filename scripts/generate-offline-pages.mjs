import { writeFile } from "node:fs/promises";
import { renderErrorPage } from "../src/lib/error-page.ts";
for (const english of [false, true]) {
  await writeFile(
    new URL(english ? "../public/offline-en.html" : "../public/offline.html", import.meta.url),
    renderErrorPage({ status: "offline", english }),
  );
}
console.log("Generated two public, dependency-free offline documents.");
