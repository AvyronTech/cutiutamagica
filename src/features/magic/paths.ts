/** Canonical routes for the three interconnected experiences (the message library and generator share one page). */
export const magicPaths = {
  gifts: { ro: "/asistent-cadouri", en: "/en/gift-finder" },
  library: { ro: "/mesaje-si-urari", en: "/en/messages-and-wishes" },
  cards: { ro: "/felicitari-personalizate", en: "/en/greeting-card-maker" },
} as const;
export type MagicTool = keyof typeof magicPaths;
export const MAGIC_TOOLS = ["gifts", "library", "cards"] as const;
export function magicPair(path: string) {
  const clean = path.replace(/\/+$/, "") || "/";
  return Object.values(magicPaths).find((pair) => pair.ro === clean || pair.en === clean) ?? null;
}
