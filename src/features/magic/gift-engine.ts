/**
 * Rule-based gift suggestions over the real catalogue. No model, no invented scores:
 * a product is suggested only when it matches at least one answer, and every reason shown
 * is one of those matches. Prices and availability always come from the catalogue row.
 */
export type GiftRecipient =
  "partner" | "mama" | "tata" | "child" | "friend" | "sibling" | "grand" | "colleague";
export type GiftOccasion = "birthday" | "christmas" | "love" | "women" | "thanks" | "halloween";
export type GiftTheme = "fantasy" | "adventure" | "tender" | "fairytale";

export type GiftAnswers = {
  recipient?: GiftRecipient;
  occasion?: GiftOccasion;
  theme?: GiftTheme;
  /** Upper price limit in lei, taken from the catalogue's own price points. */
  budget?: number;
};

export type GiftProduct = {
  slug: string;
  name: string;
  tagline: string;
  melody: string | null;
  price: number | null;
  imageUrl: string | null;
  availability: "available" | "coming_soon" | "out_of_stock";
  collection: "story" | "emotion" | "dedicated";
};

type Tags = {
  recipients: readonly GiftRecipient[];
  occasions: readonly GiftOccasion[];
  themes: readonly GiftTheme[];
};

/**
 * Editorial classification of the current collection, kept in code (no database change).
 * It describes who a model suits; it never overrides catalogue facts. Owner to review.
 */
export const giftTags: Readonly<Record<string, Tags>> = {
  "hp-keeper": {
    themes: ["fantasy"],
    recipients: ["friend", "partner", "sibling", "child"],
    occasions: ["birthday", "christmas"],
  },
  "hp-always": {
    themes: ["fantasy"],
    recipients: ["partner", "friend", "sibling"],
    occasions: ["birthday", "love", "christmas"],
  },
  "got-winter": {
    themes: ["fantasy"],
    recipients: ["friend", "partner", "sibling", "colleague"],
    occasions: ["birthday", "christmas"],
  },
  "lotr-rings": {
    themes: ["fantasy", "adventure"],
    recipients: ["friend", "partner", "sibling"],
    occasions: ["birthday", "christmas"],
  },
  pirates: {
    themes: ["adventure"],
    recipients: ["friend", "child", "tata", "sibling"],
    occasions: ["birthday"],
  },
  "starwars-dad": {
    themes: ["adventure"],
    recipients: ["tata"],
    occasions: ["birthday", "christmas", "thanks"],
  },
  sunshine: {
    themes: ["tender"],
    recipients: ["mama", "partner", "child", "friend", "grand"],
    occasions: ["birthday", "thanks", "love", "women"],
  },
  "falling-in-love": {
    themes: ["tender"],
    recipients: ["partner"],
    occasions: ["love", "birthday"],
  },
  kitten: {
    themes: ["tender", "fairytale"],
    recipients: ["child", "partner", "friend"],
    occasions: ["birthday", "love"],
  },
  fairy: {
    themes: ["fairytale"],
    recipients: ["child", "friend", "mama"],
    occasions: ["birthday", "women"],
  },
  halloween: {
    themes: ["fairytale"],
    recipients: ["friend", "child"],
    occasions: ["halloween"],
  },
};

const collectionThemes: Record<GiftProduct["collection"], readonly GiftTheme[]> = {
  story: ["fantasy"],
  emotion: ["tender"],
  dedicated: [],
};

export function tagsFor(product: Pick<GiftProduct, "slug" | "collection">): Tags {
  return (
    giftTags[product.slug] ?? {
      recipients: [],
      occasions: [],
      themes: collectionThemes[product.collection] ?? [],
    }
  );
}

export const GIFT_WEIGHTS = { theme: 4, recipient: 3, occasion: 3 } as const;
export type GiftReason = "theme" | "recipient" | "occasion";
export type GiftMatch = { product: GiftProduct; score: number; reasons: GiftReason[] };

const orderable = (product: GiftProduct) =>
  product.availability === "available" && typeof product.price === "number" && product.price > 0;

/** Budget steps are the catalogue's real price points; fewer than two means no question. */
export function budgetOptions(products: readonly GiftProduct[]): number[] {
  const prices = [...new Set(products.filter(orderable).map((p) => p.price as number))].sort(
    (a, b) => a - b,
  );
  if (prices.length < 2) return [];
  if (prices.length <= 3) return prices;
  return [prices[0]!, prices[Math.floor((prices.length - 1) / 2)]!, prices[prices.length - 1]!];
}

export function hasPreference(answers: GiftAnswers): boolean {
  return Boolean(answers.recipient || answers.occasion || answers.theme);
}

export function recommendGifts(
  products: readonly GiftProduct[],
  answers: GiftAnswers,
): { main: GiftMatch | null; alternatives: GiftMatch[]; overBudget: number } {
  const candidates = products.filter(orderable);
  const affordable = candidates.filter(
    (p) => answers.budget === undefined || (p.price as number) <= answers.budget,
  );
  const matches: GiftMatch[] = [];
  for (const product of affordable) {
    const tags = tagsFor(product);
    const reasons: GiftReason[] = [];
    let score = 0;
    if (answers.theme && tags.themes.includes(answers.theme)) {
      reasons.push("theme");
      score += GIFT_WEIGHTS.theme;
    }
    if (answers.recipient && tags.recipients.includes(answers.recipient)) {
      reasons.push("recipient");
      score += GIFT_WEIGHTS.recipient;
    }
    if (answers.occasion && tags.occasions.includes(answers.occasion)) {
      reasons.push("occasion");
      score += GIFT_WEIGHTS.occasion;
    }
    if (score > 0) matches.push({ product, score, reasons });
  }
  // Ready-to-order models first, then the stronger match, then the lower price.
  matches.sort(
    (a, b) =>
      Number(b.product.availability === "available") -
        Number(a.product.availability === "available") ||
      b.score - a.score ||
      // Equal match: the model described for fewer kinds of people is the more specific choice.
      tagsFor(a.product).recipients.length - tagsFor(b.product).recipients.length ||
      (a.product.price as number) - (b.product.price as number) ||
      a.product.slug.localeCompare(b.product.slug),
  );
  const main = matches[0] ?? null;
  const floor = main ? Math.max(GIFT_WEIGHTS.recipient, main.score / 2) : 0;
  return {
    main,
    alternatives: main
      ? matches
          .slice(1)
          .filter((m) => m.score >= floor)
          .slice(0, 2)
      : [],
    overBudget: candidates.length - affordable.length,
  };
}
