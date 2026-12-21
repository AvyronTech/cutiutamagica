import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { fileURLToPath } from "node:url";

// Both homepages mount the same scenes. Omit only selectors owned by other layouts.
const outsideHome =
  /^\.(?:checkout-|customer-|admin-|privacy-policy|assembly-|product-world|product-discovery|product-detail|product-model|product-share|product-delivery|product-mobile|product-review|catalog-|about-us-|gift-guide-|delivery-|return-|personalization-product|personalization-space|box-model-|melody-progress)/;
// Product pages keep their shared layout, gallery, audio, cart overlays and controls.
// These selector prefixes belong exclusively to other page layouts.
const outsideProduct =
  /^\.(?:checkout-|customer-|admin-|privacy-policy|assembly-|about-us-|gift-guide-|return-|personalization-product|personalization-space|box-model-|landing-|hero-world|hero-photo|hero-feature|gift-calendar|collection-scene|upcoming-|personalization-compact|personalization-coming|review-carousel|story-invitation)/;
// Only chapter-owned selectors move out of the initial stylesheet. Shared layout,
// hero, cinematic loader, navigation, controls and utility classes remain critical.
const laterChapter =
  /^\.(?:collection-scene|scene-|spotlight-|upcoming-|personalization-compact|personalization-scene|personalization-coming|gift-calendar|landing-rewards|landing-faq|landing-about-entry|review-carousel|review-empty|story-invitation|ecosystem-)/;
export default defineConfig(({ command }) => ({
  // Development uses disposable local bindings, never the production account.
  resolve:
    command === "serve"
      ? {
          alias: {
            "cloudflare:workers": fileURLToPath(
              new URL("./src/preview/runtime.ts", import.meta.url),
            ),
          },
        }
      : {},
  ...(command === "serve" ? { ssr: { external: ["wrangler"] } } : {}),
  // Wrangler uploads the framework output without re-bundling the server modules.
  environments: { ssr: { build: { minify: true } } },
  css: {
    postcss: {
      plugins: [
        {
          postcssPlugin: "storefront-page-styles",
          OnceExit(root, { result }) {
            const file = result.opts.from?.split("?")[0] ?? "";
            if (file.endsWith("/styles-product.css")) {
              root.walkRules((rule) => {
                if (rule.selectors.every((selector) => outsideProduct.test(selector)))
                  rule.remove();
              });
              return;
            }
            const deferred = file.endsWith("/styles-home-deferred.css");
            if (!deferred && !file.endsWith("/styles-home.css")) return;
            root.walkRules((rule) => {
              if (rule.selectors.every((selector) => outsideHome.test(selector))) {
                rule.remove();
                return;
              }
              if (
                deferred
                  ? !rule.selectors.some((selector) => laterChapter.test(selector))
                  : rule.selectors.every((selector) => laterChapter.test(selector))
              )
                rule.remove();
            });
            if (deferred)
              root.walkAtRules((rule) => {
                if (["font-face", "property", "keyframes"].includes(rule.name)) rule.remove();
              });
          },
        },
      ],
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("react-dom") || id.includes("/react/")) return "react-vendor";
          if (id.includes("@tanstack")) return "tanstack-vendor";
          if (id.includes("framer-motion") || id.includes("motion-dom")) return "motion-vendor";
          if (id.includes("@radix-ui")) return "ui-vendor";
          return undefined;
        },
      },
    },
  },
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    ...(command === "serve"
      ? [
          {
            name: "cutiuta-editor-bindings",
            enforce: "pre" as const,
            transform(code: string, id: string, options?: { ssr?: boolean }) {
              if (!options?.ssr || !id.includes("/src/") || !code.includes('"cloudflare:workers"'))
                return;
              return code.replaceAll('"cloudflare:workers"', '"@/preview/runtime"');
            },
          },
        ]
      : []),
    ...(command === "build"
      ? [
          cloudflare({
            viteEnvironment: { name: "ssr" },
            ...(process.env.CUTIUTA_DEV_STATE
              ? { persistState: { path: process.env.CUTIUTA_DEV_STATE }, remoteBindings: false }
              : {}),
          }),
        ]
      : []),
    tsConfigPaths(),
    tailwindcss(),
    tanstackStart({
      ...(command === "serve" ? { server: { entry: "preview/server.ts" } } : {}),
      importProtection: {
        behavior: "error",
        client: {
          files: ["**/server/**"],
          specifiers: ["server-only"],
        },
      },
    }),
    viteReact(),
  ],
}));
