import { CARD_FORMATS, cardFonts, renderCard, type CardState } from "./card-render";

/** Makes sure the brand fonts (with Romanian diacritics) are ready before drawing. */
export async function ensureCardFonts(state: CardState): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const sample = `${state.recipient}${state.title}${state.message}${state.signature}ăâîșțĂÂÎȘȚ`;
  await Promise.all(
    cardFonts(state).map((font) => document.fonts.load(font, sample).catch(() => [])),
  ).catch(() => undefined);
}

export async function cardPng(state: CardState): Promise<Blob> {
  await ensureCardFonts(state);
  const { w, h } = CARD_FORMATS[state.format];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  renderCard(context, w, h, state);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("PNG export failed"))),
      "image/png",
    ),
  );
}

const MM_TO_PT = 72 / 25.4;

/** Page size in PDF points: A6 is exactly 105 × 148 mm; screen formats use 96 px per inch. */
export function pdfPageSize(format: CardState["format"]): [number, number] {
  const { w, h, mm } = CARD_FORMATS[format];
  return mm ? [mm[0] * MM_TO_PT, mm[1] * MM_TO_PT] : [w * 0.75, h * 0.75];
}

export async function cardPdf(state: CardState): Promise<Blob> {
  const [png, { PDFDocument }] = await Promise.all([cardPng(state), import("pdf-lib")]);
  const pdf = await PDFDocument.create();
  pdf.setTitle("Cutiuța Magică");
  const [width, height] = pdfPageSize(state.format);
  const page = pdf.addPage([width, height]);
  const image = await pdf.embedPng(new Uint8Array(await png.arrayBuffer()));
  page.drawImage(image, { x: 0, y: 0, width, height });
  const bytes = await pdf.save();
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}
