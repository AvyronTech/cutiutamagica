import {
  OCCASION_SEASON,
  type Length,
  type Occasion,
  type Recipient,
  type Season,
  type Style,
  type Tone,
} from "../taxonomy";

/** Compact authoring row: three-letter code (recipient, tone, style), Romanian, English. */
export type RawMessage = readonly [code: string, ro: string, en: string];

export type MagicMessage = {
  id: string;
  occasion: Occasion;
  recipient: Recipient;
  tone: Tone;
  style: Style;
  length: Length;
  season: Season;
  ro: string;
  en: string;
};

const recipients: Record<string, Recipient> = {
  a: "any",
  m: "mama",
  t: "tata",
  p: "partner",
  f: "friend",
  c: "child",
  g: "grand",
  s: "sibling",
  k: "colleague",
  r: "teacher",
};
const tones: Record<string, Tone> = {
  w: "warm",
  f: "funny",
  r: "romantic",
  s: "solemn",
  n: "nostalgic",
};
const styles: Record<string, Style> = { c: "classic", p: "poetic", m: "modern" };

export function messageLength(text: string): Length {
  return text.length < 80 ? "short" : text.length < 125 ? "medium" : "long";
}

export function expand(occasion: Occasion, rows: readonly RawMessage[]): MagicMessage[] {
  return rows.map(([code, ro, en], index) => {
    const recipient = recipients[code.charAt(0)];
    const tone = tones[code.charAt(1)];
    const style = styles[code.charAt(2)];
    if (!recipient || !tone || !style) throw new Error(`Invalid message code: ${occasion} ${code}`);
    return {
      id: `${occasion}-${index + 1}`,
      occasion,
      recipient,
      tone,
      style,
      length: messageLength(ro),
      season: OCCASION_SEASON[occasion],
      ro,
      en,
    };
  });
}
