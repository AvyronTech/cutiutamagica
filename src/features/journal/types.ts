/** Jurnalul Cutiuței: conținut editorial tipizat, independent de catalogul live și de prețuri. */
export type JournalLang = "ro" | "en";
export type JournalThemeId = "povesti" | "atelier" | "magazin" | "colectii";
export type JournalTone = "winter" | "kitten" | "sunshine" | "workshop" | "delivery" | "pumpkin";

export type JournalImage = {
  /** Fișier existent în `public/`, servit ca rezervă. */
  src: string;
  /** Variante AVIF existente, descrise ca `srcset`. */
  avifSrcSet?: string;
  width: number;
  height: number;
  /** `object-position` pentru cadrele decupate din CSS. */
  focus?: string;
  /** Raportul cadrului afișat, când fotografia se decupează din CSS (ex. "16 / 15"). */
  aspect?: string;
};

export type JournalBlock =
  | { type: "h2"; id: string; text: string }
  | { type: "p"; text: string }
  | { type: "list"; items: string[] }
  | { type: "note"; text: string }
  | { type: "figure"; image: JournalImage; alt: string; caption: string }
  | { type: "facts"; items: { label: string; value: string }[] }
  | { type: "size"; width: string; depth: string; height: string; caption: string };

/** Un singur CTA per articol; destinațiile sunt pagini existente ale magazinului. */
export type JournalCta =
  | { kind: "product"; productId: string }
  | { kind: "workshop" }
  | { kind: "delivery" }
  | { kind: "service"; serviceId: string };

export type JournalCopy = {
  slug: string;
  /** H1 */
  title: string;
  seoTitle: string;
  description: string;
  /** O propoziție utilă pentru carduri. */
  summary: string;
  intro: string;
  heroAlt: string;
  heroCaption: string;
  shareText: string;
  body: JournalBlock[];
  cta: { eyebrow: string; title: string; text: string; label: string };
};

export type JournalArticle = {
  id: string;
  theme: JournalThemeId;
  tone: JournalTone;
  /** Data reală a publicării în draft, ISO. */
  published: string;
  modified?: string;
  order: number;
  /** Modelul din `src/data/products.ts`, pentru poveștile de model. */
  productId?: string;
  hero: JournalImage;
  /** Fotografie potrivită pentru un cadru lat, când articolul este recomandat. */
  wide?: JournalImage;
  shareImage: string;
  toc?: boolean;
  sources?: { url: string; label: string }[];
  cta: JournalCta;
  /** Cel mult două articole înrudite, după id. */
  related: string[];
  copy: Record<JournalLang, JournalCopy>;
};

export type JournalTheme = {
  id: JournalThemeId;
  image: JournalImage;
  copy: Record<JournalLang, { name: string; description: string; imageAlt: string }>;
};
