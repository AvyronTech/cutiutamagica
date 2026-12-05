import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

// English editorial routes use the same cascade and controls, but do not mount
// the Romanian product, checkout, studio or account layouts.
const otherLayouts =
  /^\.(?:product-(?:world|discovery|delivery|detail|review|share|card|related|about|addon)|checkout-|customer-|about-(?:box|opening|us)|assembly-|personalization-|landing-|catalog-|admin-|spotlight-|gift-guide-|upcoming-|privacy-policy|hero-|page-story-loader)/;

export default defineConfig({
  css: {
    postcss: {
      plugins: [
        {
          postcssPlugin: "english-editorial-styles",
          OnceExit(root, { result }) {
            if (!result.opts.from?.split("?")[0].endsWith("/styles-english.css")) return;
            root.walkRules((rule) => {
              if (rule.selectors.every((selector) => otherLayouts.test(selector))) rule.remove();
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
    cloudflare({
      viteEnvironment: { name: "ssr" },
      ...(process.env.CUTIUTA_DEV_STATE
        ? { persistState: { path: process.env.CUTIUTA_DEV_STATE }, remoteBindings: false }
        : {}),
    }),
    tsConfigPaths(),
    tailwindcss(),
    tanstackStart({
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
});
