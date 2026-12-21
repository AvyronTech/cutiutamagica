export type Lang = "ro" | "en";
type Labels = Record<string, readonly [ro: string, en: string]>;

export const RECIPIENTS = {
  any: ["Oricine", "Anyone"],
  mama: ["Mama", "Mum"],
  tata: ["Tata", "Dad"],
  partner: ["Persoana iubită", "Partner"],
  friend: ["Prieten sau prietenă", "Friend"],
  child: ["Copil", "Child"],
  grand: ["Bunici", "Grandparents"],
  sibling: ["Frate sau soră", "Brother or sister"],
  colleague: ["Coleg sau colegă", "Colleague"],
  teacher: ["Profesor sau mentor", "Teacher or mentor"],
} as const satisfies Labels;

export const OCCASIONS = {
  birthday: ["Zi de naștere", "Birthday"],
  nameday: ["Onomastică", "Name day"],
  christmas: ["Crăciun", "Christmas"],
  newyear: ["Anul Nou", "New Year"],
  easter: ["Paște", "Easter"],
  women: ["8 Martie și Ziua Mamei", "Women's Day and Mother's Day"],
  love: ["Dragoste și Valentine's Day", "Love and Valentine's Day"],
  anniversary: ["Aniversare de cuplu", "Couple anniversary"],
  wedding: ["Nuntă", "Wedding"],
  baby: ["Nou-născut și botez", "New baby and christening"],
  thanks: ["Mulțumire", "Thank you"],
  support: ["Încurajare, succes și însănătoșire", "Encouragement, good luck and get well"],
  missing: ["Dor", "Missing you"],
} as const satisfies Labels;

export const TONES = {
  warm: ["Cald", "Warm"],
  funny: ["Amuzant", "Playful"],
  romantic: ["Romantic", "Romantic"],
  solemn: ["Elegant", "Elegant"],
  nostalgic: ["Nostalgic", "Nostalgic"],
} as const satisfies Labels;

export const STYLES = {
  classic: ["Clasic", "Classic"],
  poetic: ["Poetic", "Poetic"],
  modern: ["Modern", "Modern"],
} as const satisfies Labels;

export const LENGTHS = {
  short: ["Scurt", "Short"],
  medium: ["Mediu", "Medium"],
  long: ["Lung", "Long"],
} as const satisfies Labels;

export const SEASONS = {
  always: ["Tot anul", "All year"],
  winter: ["Iarnă", "Winter"],
  spring: ["Primăvară", "Spring"],
} as const satisfies Labels;

export type Recipient = keyof typeof RECIPIENTS;
export type Occasion = keyof typeof OCCASIONS;
export type Tone = keyof typeof TONES;
export type Style = keyof typeof STYLES;
export type Length = keyof typeof LENGTHS;
export type Season = keyof typeof SEASONS;

export const OCCASION_SEASON: Record<Occasion, Season> = {
  birthday: "always",
  nameday: "always",
  christmas: "winter",
  newyear: "winter",
  easter: "spring",
  women: "spring",
  love: "winter",
  anniversary: "always",
  wedding: "always",
  baby: "always",
  thanks: "always",
  support: "always",
  missing: "always",
};

export function label(group: Labels, key: string, lang: Lang): string {
  const entry = group[key];
  return entry ? entry[lang === "en" ? 1 : 0] : key;
}
export function options(group: Labels, lang: Lang): { value: string; label: string }[] {
  return Object.keys(group).map((value) => ({ value, label: label(group, value, lang) }));
}
