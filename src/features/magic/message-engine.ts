import type { MagicMessage } from "./corpus/types";
import type { Lang, Length, Occasion, Recipient, Season, Style, Tone } from "./taxonomy";

export type MessageFilters = {
  q?: string;
  recipient?: Recipient | "";
  occasion?: Occasion | "";
  tone?: Tone | "";
  style?: Style | "";
  length?: Length | "";
  season?: Season | "";
};
export type MessageSort = "relevance" | "short" | "long" | "az";

export const INPUT_LIMITS = {
  name: 40,
  signature: 40,
  title: 60,
  message: 600,
  search: 80,
} as const;

/** Keeps user text plain: no control or invisible characters, bounded length. */
export function cleanInput(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(
      // eslint-disable-next-line no-control-regex -- stripping control characters is the point
      /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g,
      "",
    )
    .replace(/\r\n?/g, "\n")
    .slice(0, max);
}

export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function filterMessages(
  list: readonly MagicMessage[],
  filters: MessageFilters,
  lang: Lang,
): MagicMessage[] {
  const words = fold(cleanInput(filters.q ?? "", INPUT_LIMITS.search))
    .split(/\s+/)
    .filter(Boolean);
  return list.filter((m) => {
    if (filters.occasion && m.occasion !== filters.occasion) return false;
    if (filters.recipient && m.recipient !== filters.recipient && m.recipient !== "any")
      return false;
    if (filters.tone && m.tone !== filters.tone) return false;
    if (filters.style && m.style !== filters.style) return false;
    if (filters.length && m.length !== filters.length) return false;
    if (filters.season && m.season !== filters.season) return false;
    if (!words.length) return true;
    const text = fold(m[lang]);
    return words.every((word) => text.includes(word));
  });
}

export function sortMessages(
  list: readonly MagicMessage[],
  sort: MessageSort,
  lang: Lang,
  recipient?: Recipient | "",
): MagicMessage[] {
  const copy = [...list];
  if (sort === "short") return copy.sort((a, b) => a[lang].length - b[lang].length);
  if (sort === "long") return copy.sort((a, b) => b[lang].length - a[lang].length);
  if (sort === "az") return copy.sort((a, b) => a[lang].localeCompare(b[lang], lang));
  // Relevance: messages written for the chosen recipient come before the universal ones.
  if (recipient)
    return copy.sort(
      (a, b) => Number(b.recipient === recipient) - Number(a.recipient === recipient),
    );
  return copy;
}

export type Relaxed = "tone" | "length" | "recipient";

/** Exact matches first; when none exist, loosen one criterion at a time and say which. */
export function messagePool(
  list: readonly MagicMessage[],
  criteria: {
    occasion: Occasion | "";
    recipient: Recipient;
    tone?: Tone | "";
    length?: Length | "";
  },
): { pool: MagicMessage[]; relaxed: Relaxed[] } {
  const attempt = (tone: boolean, length: boolean, recipient: boolean) =>
    list.filter(
      (m) =>
        m.occasion === criteria.occasion &&
        (recipient
          ? m.recipient === criteria.recipient ||
            (criteria.recipient === "any" ? true : m.recipient === "any")
          : true) &&
        (!tone || !criteria.tone || m.tone === criteria.tone) &&
        (!length || !criteria.length || m.length === criteria.length),
    );
  const steps: { args: [boolean, boolean, boolean]; relaxed: Relaxed[] }[] = [
    { args: [true, true, true], relaxed: [] },
    { args: [true, false, true], relaxed: ["length"] },
    { args: [false, true, true], relaxed: ["tone"] },
    { args: [false, false, true], relaxed: ["tone", "length"] },
    { args: [false, false, false], relaxed: ["tone", "length", "recipient"] },
  ];
  for (const step of steps) {
    const pool = attempt(...step.args);
    if (!pool.length) continue;
    // Texts written for this very person come first; universal ones only fill a thin choice.
    const own = pool.filter((m) => m.recipient === criteria.recipient);
    return { pool: step.args[2] && own.length >= 4 ? own : pool, relaxed: step.relaxed };
  }
  return { pool: [], relaxed: [] };
}

function seededOrder<T extends { id: string }>(pool: readonly T[], seed: number): T[] {
  let state = seed >>> 0 || 1;
  const next = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
  const order = [...pool];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    const a = order[i]!;
    order[i] = order[j]!;
    order[j] = a;
  }
  return order;
}

/**
 * Next variant never repeats one already shown. When every variant was seen it reports
 * `exhausted` and starts a new round, avoiding the one shown last.
 */
export function pickVariant(
  pool: readonly MagicMessage[],
  seen: ReadonlySet<string>,
  seed: number,
  lastId?: string,
): { message: MagicMessage | null; exhausted: boolean } {
  if (!pool.length) return { message: null, exhausted: false };
  const order = seededOrder(pool, seed);
  const fresh = order.find((m) => !seen.has(m.id));
  if (fresh) return { message: fresh, exhausted: false };
  return { message: order.find((m) => m.id !== lastId) ?? order[0]!, exhausted: true };
}

const closings: Record<Tone, readonly [ro: string, en: string]> = {
  warm: ["Cu drag,", "With love,"],
  funny: ["Cu drag și cu zâmbet,", "With love and a grin,"],
  romantic: ["Cu toată dragostea,", "All my love,"],
  solemn: ["Cu prețuire,", "With warm regards,"],
  nostalgic: ["Cu dor,", "Thinking of you,"],
};

/** Greeting and signature are added locally and only when the person typed them. */
export function composeMessage(
  text: string,
  personal: { name?: string; signature?: string; tone: Tone },
  lang: Lang,
): string {
  const name = cleanInput(personal.name ?? "", INPUT_LIMITS.name)
    .replace(/\s+/g, " ")
    .trim();
  const signature = cleanInput(personal.signature ?? "", INPUT_LIMITS.signature)
    .replace(/\s+/g, " ")
    .trim();
  const parts: string[] = [];
  if (name) parts.push(lang === "en" ? `Dear ${name},` : `Dragă ${name},`);
  parts.push(text);
  if (signature) parts.push(`${closings[personal.tone][lang === "en" ? 1 : 0]}\n${signature}`);
  return parts.join("\n\n");
}

/** A local, compositional fallback. Every occasion and tone has its own meaningful phrases. */
const occasionOpenings: Record<Occasion, readonly [string, string]> = {
  birthday: [
    "La mulți ani! Să ai parte de un an cu sănătate, curaj și clipe de neuitat.",
    "Happy birthday! May your year bring good health, courage and wonderful moments.",
  ],
  nameday: [
    "De ziua numelui tău, îți trimit cele mai frumoase gânduri.",
    "For your name day, I'm sending you my warmest wishes.",
  ],
  christmas: [
    "Fie ca zilele de Crăciun să îți aducă liniște, bucurie și oameni dragi aproape.",
    "May Christmas bring you peace, joy and the people you love close by.",
  ],
  newyear: [
    "Să începi anul cu încredere și să găsești motive de bucurie în fiecare lună.",
    "May you begin the year with confidence and find reasons for joy in every month.",
  ],
  easter: [
    "Sărbători de Paște cu sănătate, liniște și momente frumoase împreună.",
    "Wishing you a peaceful Easter, with good health and lovely moments together.",
  ],
  women: [
    "Îți doresc o primăvară luminată, cu timp pentru tine și bucurii pe măsura inimii tale.",
    "Wishing you a bright spring, time for yourself and joy worthy of your heart.",
  ],
  love: [
    "Îți trimit un gând de dragoste pentru toate lucrurile frumoase pe care le aduci în viața mea.",
    "Sending you a loving thought for all the beautiful things you bring into my life.",
  ],
  anniversary: [
    "Sărbătorim astăzi amintirile care ne-au adus aici și toate zilele care ne așteaptă.",
    "Today we celebrate the memories that brought us here and the days still ahead.",
  ],
  wedding: [
    "Să vă construiți împreună o viață plină de înțelegere, răbdare și bucurii.",
    "May you build a life together filled with understanding, patience and joy.",
  ],
  baby: [
    "Bun venit micii minuni! Vă doresc sănătate și clipe de neuitat în familie.",
    "Welcome to the little miracle! Wishing your family good health and unforgettable moments.",
  ],
  thanks: [
    "Îți mulțumesc pentru gesturile care au contat și pentru sprijinul oferit.",
    "Thank you for the gestures that mattered and the support you gave.",
  ],
  support: [
    "Îți doresc putere pentru pasul următor și răgaz pentru zilele mai grele.",
    "Wishing you strength for the next step and gentleness on the harder days.",
  ],
  missing: [
    "Chiar dacă distanța ne desparte, gândurile mele ajung mereu la tine.",
    "Even when distance keeps us apart, my thoughts always find their way to you.",
  ],
};
const recipientThoughts: Record<Recipient, readonly [string, string]> = {
  any: ["Sper să păstrezi acest gând aproape.", "I hope you keep this thought close."],
  mama: [
    "Îți port cu recunoștință grija și căldura pe care mi le-ai oferit.",
    "I carry your care and warmth with gratitude.",
  ],
  tata: [
    "Apreciez încrederea și sprijinul tău, în toate lucrurile mici și mari.",
    "I appreciate your confidence and support in all the little and big things.",
  ],
  partner: ["Îmi place să adun amintiri alături de tine.", "I love collecting memories with you."],
  friend: [
    "Prețuiesc prietenia noastră și toate întâmplările pe care le împărțim.",
    "I treasure our friendship and the moments we share.",
  ],
  child: [
    "Păstrează-ți mereu curiozitatea și bucuria de a descoperi lumea.",
    "Always keep your curiosity and joy in discovering the world.",
  ],
  grand: [
    "Îți port poveștile cu mine și le păstrez cu drag.",
    "I carry your stories with me and treasure them.",
  ],
  sibling: [
    "Mă bucur că împărțim atâtea amintiri și povești.",
    "I'm glad we share so many memories and stories.",
  ],
  colleague: [
    "Apreciez felul în care colaborăm și lucrurile pe care le construim împreună.",
    "I appreciate how we work together and what we build.",
  ],
  teacher: [
    "Îți mulțumesc pentru răbdare și pentru lucrurile care mi-au rămas.",
    "Thank you for your patience and the lessons that stayed with me.",
  ],
};
const toneClosings: Record<Tone, readonly [string, string][]> = {
  warm: [
    ["Să te însoțească mereu un gând bun.", "May a kind thought always be with you."],
    [
      "Sper să-ți aducă acest dar un zâmbet sincer.",
      "I hope this gift brings you a genuine smile.",
    ],
  ],
  funny: [
    [
      "Să ai motive de zâmbit și o porție generoasă de noroc!",
      "Here's to plenty of smiles and a generous helping of luck!",
    ],
    [
      "Păstrează-ți umorul bun și pofta de aventură.",
      "Keep your good humour and your sense of adventure.",
    ],
  ],
  romantic: [
    [
      "Să găsești în fiecare melodie o amintire dragă.",
      "May every melody bring back a treasured memory.",
    ],
    [
      "Îți trimit toată căldura unui gând spus din inimă.",
      "Sending all the warmth of a thought spoken from the heart.",
    ],
  ],
  solemn: [
    [
      "Îți doresc în continuare împliniri și bucurii pe măsura eforturilor tale.",
      "Wishing you continued fulfilment and happiness worthy of your efforts.",
    ],
    [
      "Primește acest gând cu toată prețuirea mea.",
      "Please accept this thought with my warmest regard.",
    ],
  ],
  nostalgic: [
    [
      "Sunt amintiri pe care o simplă melodie le poate readuce aproape.",
      "Some memories return with just a simple melody.",
    ],
    ["Sper să ne întâlnim din nou cu aceeași bucurie.", "I hope we meet again with that same joy."],
  ],
};
export function generateOriginalMessage(
  criteria: {
    occasion: Occasion | "";
    recipient: Recipient;
    tone?: Tone | "";
    length?: Length | "";
  },
  lang: Lang,
  variant = 0,
) {
  const index = lang === "en" ? 1 : 0,
    tone = criteria.tone || "warm",
    opening = criteria.occasion
      ? occasionOpenings[criteria.occasion][index]
      : [
          "Un gând bun pentru tine, într-o zi în care mi-am amintit cât de mult contezi.",
          "A kind thought for you, on a day when I remembered how much you matter.",
        ][index],
    thought = recipientThoughts[criteria.recipient][index],
    closing = toneClosings[tone][variant % toneClosings[tone].length][index];
  if (criteria.length === "short") return `${opening} ${closing}`;
  if (criteria.length === "long")
    return `${opening}\n\n${thought} ${closing}\n\n${lang === "ro" ? "Să rămână ziua de azi o amintire frumoasă, pe care să o porți cu tine." : "May today become a lovely memory you can carry with you."}`;
  return `${opening} ${thought} ${closing}`;
}
