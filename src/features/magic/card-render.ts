/**
 * Greeting cards are drawn in code on a canvas: one renderer serves the live preview and
 * the PNG/PDF export, so what you see is what you download. No artwork is fetched.
 */
export type CardFormat = "square" | "story" | "whatsapp" | "a6";
export const CARD_FORMATS: Record<
  CardFormat,
  { w: number; h: number; ro: string; en: string; mm?: readonly [number, number] }
> = {
  square: { w: 1080, h: 1080, ro: "Pătrat", en: "Square" },
  story: { w: 1080, h: 1920, ro: "Story", en: "Story" },
  whatsapp: { w: 1200, h: 1500, ro: "WhatsApp 4:5", en: "WhatsApp 4:5" },
  // A6 at 300 dpi: 105 × 148 mm.
  a6: { w: 1240, h: 1748, ro: "A6 imprimare", en: "A6 print", mm: [105, 148] },
};

export type CardFont = "serif" | "italic" | "sans";
export type CardAlign = "left" | "center" | "right";
export type CardPosition = "top" | "middle" | "bottom";
export type CardState = {
  template: string;
  palette: number;
  format: CardFormat;
  recipient: string;
  title: string;
  message: string;
  signature: string;
  font: CardFont;
  /** 0.7 – 1.4, multiplies every text size. */
  scale: number;
  /** Empty string uses the palette's own ink. */
  color: string;
  align: CardAlign;
  position: CardPosition;
  autoFit: boolean;
};

type Palette = readonly [bgA: string, bgB: string, ink: string, accent: string];
type Ornament =
  | "sparkles"
  | "notes"
  | "wreath"
  | "hearts"
  | "snow"
  | "forest"
  | "blossom"
  | "confetti"
  | "sunrise"
  | "moon"
  | "deco"
  | "ribbon";
export type CardTemplate = {
  id: string;
  ro: string;
  en: string;
  ornament: Ornament;
  palettes: readonly [Palette, Palette, Palette];
};

export const CARD_TEMPLATES: readonly CardTemplate[] = [
  {
    id: "stele",
    ro: "Cer înstelat",
    en: "Starry sky",
    ornament: "sparkles",
    palettes: [
      ["#1b2238", "#0d1222", "#f4e9d2", "#e0b96a"],
      ["#2b1a2f", "#140c17", "#f6e7da", "#e3b27a"],
      ["#f7f0e3", "#eadfc9", "#35261a", "#b08336"],
    ],
  },
  {
    id: "melodie",
    ro: "Melodie",
    en: "Melody",
    ornament: "notes",
    palettes: [
      ["#f6eedd", "#e9dcc2", "#3a2a1c", "#a8742c"],
      ["#2a1c14", "#150d09", "#f3e6cf", "#d9a85a"],
      ["#e9efe6", "#d3dfd0", "#24352b", "#7a8f4e"],
    ],
  },
  {
    id: "cununa",
    ro: "Cunună",
    en: "Wreath",
    ornament: "wreath",
    palettes: [
      ["#f4f1e6", "#e4e2cf", "#2c3a2a", "#6f8a52"],
      ["#1f2a22", "#101712", "#eef0e2", "#a9c08a"],
      ["#f8ece6", "#efd9cf", "#4a2c2a", "#b56b5f"],
    ],
  },
  {
    id: "inimi",
    ro: "Inimi",
    en: "Hearts",
    ornament: "hearts",
    palettes: [
      ["#fbeeee", "#f3d6d6", "#5a1f2a", "#c2475a"],
      ["#3a1420", "#1c0910", "#fbe6e2", "#e68a8f"],
      ["#f8f1e4", "#ecdfc8", "#3d2a1f", "#b8873a"],
    ],
  },
  {
    id: "fulgi",
    ro: "Fulgi de nea",
    en: "Snowfall",
    ornament: "snow",
    palettes: [
      ["#17304a", "#0b1a2b", "#eef6fb", "#bcdcf0"],
      ["#7d1f24", "#4a0f14", "#fbf1e4", "#f0cf8a"],
      ["#eef4f7", "#d8e6ee", "#1f3a50", "#5d8fb0"],
    ],
  },
  {
    id: "padure",
    ro: "Pădure de iarnă",
    en: "Winter forest",
    ornament: "forest",
    palettes: [
      ["#f3efe4", "#e2dcc8", "#22382b", "#2f5a3f"],
      ["#12281f", "#08140f", "#f3ead2", "#d9b45e"],
      ["#7a1e22", "#3f0e11", "#fbf0df", "#f1d7a0"],
    ],
  },
  {
    id: "primavara",
    ro: "Primăvară",
    en: "Spring",
    ornament: "blossom",
    palettes: [
      ["#fdf3ee", "#f7dcd5", "#4b2b33", "#e08a9a"],
      ["#eef5e8", "#d9e8cf", "#2c3f2a", "#d98fa0"],
      ["#fff6dc", "#f6e4a8", "#4a3a16", "#d8a02c"],
    ],
  },
  {
    id: "sarbatoare",
    ro: "Sărbătoare",
    en: "Celebration",
    ornament: "confetti",
    palettes: [
      ["#fbf4e6", "#f1e3c6", "#33261c", "#d0902f"],
      ["#1e1a2e", "#0e0c18", "#f6efe2", "#e8b34f"],
      ["#eaf3f4", "#cfe3e6", "#1f3a40", "#e07a5f"],
    ],
  },
  {
    id: "rasarit",
    ro: "Răsărit",
    en: "Sunrise",
    ornament: "sunrise",
    palettes: [
      ["#ffe9c4", "#f6b77a", "#4a2a12", "#e0862f"],
      ["#f9d9c8", "#e79a8a", "#4b1f24", "#c9584f"],
      ["#fdf6e3", "#f3df9e", "#3f3413", "#caa02a"],
    ],
  },
  {
    id: "luna",
    ro: "Lună și stele",
    en: "Moon and stars",
    ornament: "moon",
    palettes: [
      ["#141b33", "#090d1b", "#f1ead6", "#f2d489"],
      ["#22302f", "#0f1717", "#eef0e2", "#cfe0b0"],
      ["#3a2238", "#1b0f1a", "#f7e9ee", "#e6b5c8"],
    ],
  },
  {
    id: "deco",
    ro: "Art Deco",
    en: "Art Deco",
    ornament: "deco",
    palettes: [
      ["#16130f", "#0b0907", "#f1e2bd", "#d4a84f"],
      ["#f6efe0", "#e8dcc2", "#2b2118", "#a67c2e"],
      ["#12302c", "#081a18", "#f1ead2", "#d9b866"],
    ],
  },
  {
    id: "panglica",
    ro: "Panglică",
    en: "Ribbon",
    ornament: "ribbon",
    palettes: [
      ["#f8f1e4", "#ecdfc8", "#3a2a1c", "#8f2630"],
      ["#f1f4ee", "#dde5d6", "#26352a", "#c79a3a"],
      ["#2a1418", "#14090b", "#f6e8d6", "#d9a85a"],
    ],
  },
];

export const DEFAULT_CARD: CardState = {
  template: "stele",
  palette: 0,
  format: "square",
  recipient: "",
  title: "",
  message: "",
  signature: "",
  font: "serif",
  scale: 1,
  color: "",
  align: "center",
  position: "middle",
  autoFit: true,
};

export function templateById(id: string): CardTemplate {
  return CARD_TEMPLATES.find((t) => t.id === id) ?? CARD_TEMPLATES[0]!;
}
export function paletteOf(state: Pick<CardState, "template" | "palette">): Palette {
  const template = templateById(state.template);
  return template.palettes[Math.min(2, Math.max(0, state.palette | 0)) as 0 | 1 | 2];
}

/** Accepts only known values, so a stored or transferred card can never smuggle anything in. */
export function parseCardState(
  raw: unknown,
  clean: (value: unknown, max: number) => string,
): CardState | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(value as T) ? (value as T) : fallback;
  const scale = typeof r["scale"] === "number" && Number.isFinite(r["scale"]) ? r["scale"] : 1;
  const color =
    typeof r["color"] === "string" && /^#[0-9a-fA-F]{6}$/.test(r["color"]) ? r["color"] : "";
  return {
    template: templateById(typeof r["template"] === "string" ? r["template"] : "").id,
    palette: [0, 1, 2].includes(Number(r["palette"])) ? Number(r["palette"]) : 0,
    format: pick(r["format"], Object.keys(CARD_FORMATS) as CardFormat[], "square"),
    recipient: clean(r["recipient"], 40),
    title: clean(r["title"], 60),
    message: clean(r["message"], 600),
    signature: clean(r["signature"], 40),
    font: pick(r["font"], ["serif", "italic", "sans"] as const, "serif"),
    scale: Math.min(1.4, Math.max(0.7, scale)),
    color,
    align: pick(r["align"], ["left", "center", "right"] as const, "center"),
    position: pick(r["position"], ["top", "middle", "bottom"] as const, "middle"),
    autoFit: r["autoFit"] !== false,
  };
}

export type Measure = (text: string) => number;

/** Greedy wrap that keeps explicit line breaks and splits words longer than the line. */
export function wrapLines(text: string, maxWidth: number, measure: Measure): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push("");
      continue;
    }
    let line = "";
    for (let word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      while (measure(word) > maxWidth && word.length > 1) {
        let cut = word.length - 1;
        while (cut > 1 && measure(word.slice(0, cut)) > maxWidth) cut--;
        lines.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      line = word;
    }
    lines.push(line);
  }
  return lines;
}

const families: Record<CardFont, { title: string; body: string }> = {
  serif: {
    title: '600 SIZEpx "Cormorant Garamond", Georgia, serif',
    body: '400 SIZEpx "Cormorant Garamond", Georgia, serif',
  },
  italic: {
    title: 'italic 400 SIZEpx "Cormorant Garamond", Georgia, serif',
    body: 'italic 400 SIZEpx "Cormorant Garamond", Georgia, serif',
  },
  sans: {
    title: '700 SIZEpx "Inter Variable", Inter, system-ui, sans-serif',
    body: '400 SIZEpx "Inter Variable", Inter, system-ui, sans-serif',
  },
};
const LABEL_FONT = '600 SIZEpx "Inter Variable", Inter, system-ui, sans-serif';
const SIGN_FONT = 'italic 400 SIZEpx "Cormorant Garamond", Georgia, serif';
const font = (template: string, size: number) => template.replace("SIZE", String(Math.round(size)));

export type CardBlock = {
  lines: string[];
  font: string;
  size: number;
  lineHeight: number;
  gap: number;
  accent?: boolean;
};
export type CardLayout = {
  blocks: CardBlock[];
  height: number;
  scale: number;
  fits: boolean;
  maxWidth: number;
  available: number;
};

/** Font strings a card needs, for preloading before the first draw. */
export function cardFonts(state: Pick<CardState, "font">): string[] {
  return [
    font(families[state.font].title, 48),
    font(families[state.font].body, 32),
    font(LABEL_FONT, 20),
    font(SIGN_FONT, 32),
  ];
}

/**
 * Pure text layout. With auto-fit it steps the size down until the text fits the safe area;
 * `fits` is false only when even the smallest size overflows.
 */
export function layoutCard(
  state: CardState,
  w: number,
  h: number,
  measureWith: (font: string) => Measure,
): CardLayout {
  const unit = w / 1080;
  const maxWidth = w * 0.74;
  const available = h * (h / w > 1.6 ? 0.6 : 0.68);
  const family = families[state.font];
  const sans = state.font === "sans";
  const build = (scale: number): CardLayout => {
    const blocks: CardBlock[] = [];
    const add = (
      text: string,
      template: string,
      base: number,
      leading: number,
      gap: number,
      accent = false,
    ) => {
      const value = text.trim();
      if (!value) return;
      const size = base * unit * scale;
      const f = font(template, size);
      blocks.push({
        lines: wrapLines(value, maxWidth, measureWith(f)),
        font: f,
        size,
        lineHeight: size * leading,
        gap: blocks.length ? gap * unit * scale : 0,
        accent,
      });
    };
    add(state.recipient.toUpperCase(), LABEL_FONT, 28, 1.3, 0, true);
    add(state.title, family.title, sans ? 78 : 96, 1.06, 26);
    add(state.message, family.body, sans ? 38 : 46, 1.34, 38);
    add(state.signature, SIGN_FONT, 50, 1.2, 44, true);
    const height = blocks.reduce((sum, b) => sum + b.gap + b.lines.length * b.lineHeight, 0);
    return { blocks, height, scale, fits: height <= available, maxWidth, available };
  };
  let scale = Math.min(1.4, Math.max(0.7, state.scale));
  let layout = build(scale);
  if (state.autoFit)
    while (!layout.fits && scale > 0.42) {
      scale *= 0.95;
      layout = build(scale);
    }
  return layout;
}

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

type Ctx = CanvasRenderingContext2D;
const shapes = {
  sparkle(c: Ctx, r: number) {
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const d = i % 2 ? r * 0.28 : r;
      c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    c.closePath();
    c.fill();
  },
  heart(c: Ctx, r: number) {
    c.beginPath();
    c.moveTo(0, r * 0.9);
    c.bezierCurveTo(-r * 1.5, -r * 0.2, -r * 0.6, -r * 1.2, 0, -r * 0.4);
    c.bezierCurveTo(r * 0.6, -r * 1.2, r * 1.5, -r * 0.2, 0, r * 0.9);
    c.fill();
  },
  note(c: Ctx, r: number) {
    c.beginPath();
    c.ellipse(-r * 0.3, r * 0.6, r * 0.42, r * 0.3, -0.4, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = r * 0.12;
    c.beginPath();
    c.moveTo(r * 0.08, r * 0.55);
    c.lineTo(r * 0.08, -r * 0.9);
    c.quadraticCurveTo(r * 0.75, -r * 0.7, r * 0.6, -r * 0.1);
    c.stroke();
  },
  snow(c: Ctx, r: number) {
    c.lineWidth = Math.max(1, r * 0.12);
    c.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      c.rotate(Math.PI / 3);
      c.beginPath();
      c.moveTo(-r, 0);
      c.lineTo(r, 0);
      c.moveTo(r * 0.55, 0);
      c.lineTo(r * 0.8, r * 0.22);
      c.moveTo(r * 0.55, 0);
      c.lineTo(r * 0.8, -r * 0.22);
      c.moveTo(-r * 0.55, 0);
      c.lineTo(-r * 0.8, r * 0.22);
      c.moveTo(-r * 0.55, 0);
      c.lineTo(-r * 0.8, -r * 0.22);
      c.stroke();
    }
  },
  leaf(c: Ctx, r: number) {
    c.beginPath();
    c.moveTo(-r, 0);
    c.quadraticCurveTo(0, -r * 0.7, r, 0);
    c.quadraticCurveTo(0, r * 0.7, -r, 0);
    c.fill();
  },
  flower(c: Ctx, r: number) {
    for (let i = 0; i < 5; i++) {
      c.rotate((Math.PI * 2) / 5);
      c.beginPath();
      c.ellipse(0, -r * 0.55, r * 0.34, r * 0.5, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha *= 0.6;
    c.beginPath();
    c.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    c.fill();
  },
  confetti(c: Ctx, r: number) {
    c.fillRect(-r * 0.7, -r * 0.25, r * 1.4, r * 0.5);
  },
  dot(c: Ctx, r: number) {
    c.beginPath();
    c.arc(0, 0, r * 0.4, 0, Math.PI * 2);
    c.fill();
  },
};

/** Scatters shapes around the edges, leaving the middle clear for the text. */
function scatter(
  c: Ctx,
  w: number,
  h: number,
  seed: number,
  count: number,
  kinds: (keyof typeof shapes)[],
  color: string,
  size: [number, number],
  alpha: [number, number] = [0.35, 0.95],
) {
  const next = rng(seed);
  c.fillStyle = color;
  c.strokeStyle = color;
  let placed = 0;
  for (let tries = 0; placed < count && tries < count * 12; tries++) {
    const x = next() * w;
    const y = next() * h;
    const r = (size[0] + next() * (size[1] - size[0])) * (w / 1080);
    const rotation = next() * Math.PI * 2;
    const a = alpha[0] + next() * (alpha[1] - alpha[0]);
    const kind = kinds[Math.floor(next() * kinds.length)]!;
    if (x > w * 0.15 && x < w * 0.85 && y > h * 0.17 && y < h * 0.83) continue;
    c.save();
    c.translate(x, y);
    c.rotate(rotation);
    c.globalAlpha = a;
    shapes[kind](c, r);
    c.restore();
    placed++;
  }
}

function frame(
  c: Ctx,
  w: number,
  h: number,
  color: string,
  inset: number,
  width: number,
  alpha = 0.7,
) {
  c.save();
  c.globalAlpha = alpha;
  c.strokeStyle = color;
  c.lineWidth = width;
  c.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  c.restore();
}

function drawOrnament(c: Ctx, w: number, h: number, kind: Ornament, [, , ink, accent]: Palette) {
  const u = w / 1080;
  switch (kind) {
    case "sparkles":
      scatter(c, w, h, 11, 46, ["sparkle", "dot"], accent, [5, 20]);
      break;
    case "notes":
      scatter(c, w, h, 23, 20, ["note"], accent, [20, 40], [0.4, 0.9]);
      frame(c, w, h, accent, 42 * u, 2 * u, 0.5);
      break;
    case "hearts":
      scatter(c, w, h, 37, 30, ["heart"], accent, [10, 34], [0.3, 0.9]);
      break;
    case "snow":
      scatter(c, w, h, 41, 26, ["snow"], accent, [12, 34], [0.4, 0.95]);
      scatter(c, w, h, 43, 40, ["dot"], ink, [3, 9], [0.3, 0.7]);
      break;
    case "blossom":
      scatter(c, w, h, 53, 22, ["flower"], accent, [16, 40], [0.5, 0.95]);
      scatter(c, w, h, 59, 26, ["leaf"], ink, [8, 18], [0.18, 0.4]);
      break;
    case "confetti":
      scatter(c, w, h, 61, 44, ["confetti", "dot"], accent, [8, 20], [0.45, 1]);
      scatter(c, w, h, 67, 30, ["confetti", "sparkle"], ink, [6, 14], [0.2, 0.45]);
      break;
    case "wreath": {
      const next = rng(71);
      c.fillStyle = accent;
      const n = 54;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        c.save();
        c.translate(w / 2 + Math.cos(a) * w * 0.455, h / 2 + Math.sin(a) * h * 0.455);
        c.rotate(a + Math.PI / 2 + (i % 2 ? 0.7 : -0.7));
        c.globalAlpha = 0.55 + next() * 0.4;
        shapes.leaf(c, (20 + next() * 12) * u);
        c.restore();
      }
      break;
    }
    case "forest": {
      const next = rng(83);
      c.fillStyle = accent;
      for (let x = -40 * u; x < w + 40 * u; x += (58 + next() * 46) * u) {
        const th = (90 + next() * 110) * u;
        const tw = th * 0.5;
        c.globalAlpha = 0.55 + next() * 0.45;
        for (let k = 0; k < 3; k++) {
          const top = h - th + (k * th) / 4.2;
          const half = (tw / 2) * (0.55 + k * 0.25);
          c.beginPath();
          c.moveTo(x, top);
          c.lineTo(x + half, top + th * 0.42);
          c.lineTo(x - half, top + th * 0.42);
          c.closePath();
          c.fill();
        }
      }
      c.globalAlpha = 1;
      scatter(c, w, h, 89, 30, ["dot"], ink, [3, 8], [0.25, 0.6]);
      break;
    }
    case "sunrise": {
      c.save();
      c.translate(w / 2, h + h * 0.02);
      c.strokeStyle = accent;
      c.fillStyle = accent;
      c.globalAlpha = 0.55;
      c.beginPath();
      c.arc(0, 0, w * 0.2, Math.PI, 0);
      c.fill();
      c.lineWidth = 5 * u;
      c.lineCap = "round";
      for (let i = 0; i <= 14; i++) {
        const a = Math.PI + (i / 14) * Math.PI;
        c.globalAlpha = 0.32;
        c.beginPath();
        c.moveTo(Math.cos(a) * w * 0.24, Math.sin(a) * w * 0.24);
        c.lineTo(Math.cos(a) * w * (i % 2 ? 0.33 : 0.4), Math.sin(a) * w * (i % 2 ? 0.33 : 0.4));
        c.stroke();
      }
      c.restore();
      break;
    }
    case "moon": {
      c.save();
      c.fillStyle = accent;
      c.globalAlpha = 0.9;
      const r = w * 0.085;
      const cx = w * 0.83;
      const cy = Math.min(h * 0.12, w * 0.16);
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.arc(cx + r * 0.42, cy - r * 0.18, r * 0.86, 0, Math.PI * 2, true);
      c.fill("evenodd");
      c.restore();
      scatter(c, w, h, 97, 34, ["sparkle", "dot"], accent, [4, 15], [0.3, 0.9]);
      break;
    }
    case "deco": {
      frame(c, w, h, accent, 38 * u, 3 * u, 0.9);
      frame(c, w, h, accent, 54 * u, 1.5 * u, 0.6);
      c.save();
      c.strokeStyle = accent;
      c.lineWidth = 2 * u;
      c.globalAlpha = 0.75;
      for (const [x, y, sx, sy] of [
        [54, 54, 1, 1],
        [w / u - 54, 54, -1, 1],
        [54, h / u - 54, 1, -1],
        [w / u - 54, h / u - 54, -1, -1],
      ] as const) {
        for (let i = 1; i <= 5; i++) {
          c.beginPath();
          c.moveTo((x + sx * i * 22) * u, y * u);
          c.lineTo(x * u, (y + sy * i * 22) * u);
          c.stroke();
        }
      }
      c.restore();
      break;
    }
    case "ribbon": {
      frame(c, w, h, accent, 40 * u, 2 * u, 0.55);
      c.save();
      c.fillStyle = accent;
      c.globalAlpha = 0.92;
      c.beginPath();
      c.moveTo(0, 190 * u);
      c.lineTo(190 * u, 0);
      c.lineTo(290 * u, 0);
      c.lineTo(0, 290 * u);
      c.closePath();
      c.fill();
      c.translate(132 * u, 132 * u);
      c.rotate(-Math.PI / 4);
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(side * 30 * u, -70 * u, side * 110 * u, -50 * u, side * 84 * u, 0);
        c.bezierCurveTo(side * 110 * u, 50 * u, side * 30 * u, 70 * u, 0, 0);
        c.fill();
      }
      c.fillStyle = ink;
      c.globalAlpha = 0.35;
      c.beginPath();
      c.arc(0, 0, 15 * u, 0, Math.PI * 2);
      c.fill();
      c.restore();
      break;
    }
  }
}

/** Background and ornament only; used for the template thumbnails too. */
export function drawCardArt(
  c: Ctx,
  w: number,
  h: number,
  state: Pick<CardState, "template" | "palette">,
) {
  const palette = paletteOf(state);
  const gradient = c.createLinearGradient(0, 0, w * 0.35, h);
  gradient.addColorStop(0, palette[0]);
  gradient.addColorStop(1, palette[1]);
  c.fillStyle = gradient;
  c.fillRect(0, 0, w, h);
  drawOrnament(c, w, h, templateById(state.template).ornament, palette);
}

export function renderCard(c: Ctx, w: number, h: number, state: CardState): CardLayout {
  c.save();
  c.clearRect(0, 0, w, h);
  drawCardArt(c, w, h, state);
  const palette = paletteOf(state);
  const layout = layoutCard(state, w, h, (f) => {
    c.font = f;
    return (text) => c.measureText(text).width;
  });
  const ink = state.color || palette[2];
  const safeTop = (h - layout.available) / 2;
  let y =
    state.position === "top"
      ? safeTop
      : state.position === "bottom"
        ? Math.max(safeTop, h - safeTop - layout.height)
        : (h - layout.height) / 2;
  const x =
    state.align === "left"
      ? (w - layout.maxWidth) / 2
      : state.align === "right"
        ? (w + layout.maxWidth) / 2
        : w / 2;
  c.textAlign = state.align;
  c.textBaseline = "middle";
  for (const block of layout.blocks) {
    y += block.gap;
    c.font = block.font;
    c.fillStyle = block.accent && !state.color ? palette[3] : ink;
    for (const line of block.lines) {
      c.fillText(line, x, y + block.lineHeight / 2);
      y += block.lineHeight;
    }
  }
  c.restore();
  return layout;
}
