import font from "./workshop-type/serif.json";
import type { PDFPage } from "pdf-lib";
import { rgb } from "pdf-lib";
import type { PrintTile } from "./workshop-print";
import type { WorkshopUnit, UnitSnapshot } from "./workshop-dossier";
const chars = font.glyphs as Record<string, (string | number)[]>;
function metrics(c: string) {
  return chars[c] ?? chars["?"];
}
export function textWidth(text: string, size: number) {
  return [...text].reduce((n, c) => n + (Number(metrics(c)[0]) * size) / font.em, 0);
}
export function workshopText(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  size: number,
  max: number,
) {
  const pt = Math.min(size, (size * max) / Math.max(0.01, textWidth(text, size)));
  for (const c of text) {
    const [advance, path] = metrics(c);
    if (path)
      page.drawSvgPath(String(path), { x, y, scale: pt / font.em, color: rgb(0.18, 0.14, 0.12) });
    x += (Number(advance) * pt) / font.em;
  }
}
export function guideText(value: string, fields: Record<string, string>) {
  return value.replace(/\{\{([a-z_]+)\}\}/g, (_, name: string) =>
    Object.hasOwn(fields, name) ? fields[name] : "",
  );
}
export function narrativeTiles(unit: WorkshopUnit, s: UnitSnapshot): PrintTile[] {
  const tiles: PrintTile[] = [],
    w = s.profile.innerWidth,
    h = s.profile.innerDepth,
    limit = Math.floor((h - 14) / 3.7);
  if (limit < 1 || w < 20) throw Error("Formatul ghidului nu permite text lizibil.");
  const edition = unit.certificate ? JSON.parse(unit.certificate) : null;
  const fields = {
    collection_name: String(edition?.name ?? ""),
    collection_story: String(edition?.story ?? ""),
    edition_number: String(edition?.number ?? ""),
    edition_total: String(edition?.total ?? ""),
    product_story: s.guide?.story ?? "",
    usage_instructions: s.guide?.use ?? "",
    maintenance_instructions: s.guide?.care ?? "",
    safety_information: s.guide?.safety ?? "",
    product_name: s.product,
    melody_name: s.melody,
    body_color: s.finish,
    magic_id: unit.serial_code,
    website_url: "cutiutamagica.eu",
  };
  const pieces = s.guide
    ? [
        [s.guide.title, s.guide.story],
        ["Cum o folosești", s.guide.use],
        ["Îngrijire", s.guide.care],
        ["Siguranță", s.guide.safety],
      ]
    : [];
  for (const [heading, source] of pieces) {
    if (!source.trim()) continue;
    const lines: string[] = [];
    let line = "";
    for (const word of guideText(source, fields).split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (line && textWidth(next, 2.7) > w - 6) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    while (lines.length)
      tiles.push({
        id: unit.serial_code + " ghid " + (tiles.length + 1),
        type: "guide",
        material: "paper",
        width: w,
        height: h,
        copy: {
          title: guideText(heading, fields),
          lines: lines.splice(0, limit),
          footer: unit.serial_code,
        },
      });
  }
  if (unit.certificate) {
    const e = JSON.parse(unit.certificate);
    tiles.push({
      id: unit.serial_code + " certificat",
      type: "certificate",
      material: "card",
      width: w,
      height: h,
      url: "https://cutiutamagica.eu/magic-id/" + unit.public_token,
      copy: {
        title: e.name,
        lines: ["No. " + e.number + " / " + e.total, s.melody, (unit.issued ?? "").slice(0, 10)],
        footer: unit.serial_code,
      },
    });
    const words = String(e.story).split(/\s+/);
    let line = "";
    const lines = [];
    for (const word of words) {
      if (line && textWidth(line + " " + word, 2.7) > w - 6) {
        lines.push(line);
        line = word;
      } else line = line ? line + " " + word : word;
    }
    if (line) lines.push(line);
    while (lines.length)
      tiles.push({
        id: unit.serial_code + " certificat",
        type: "guide",
        material: "card",
        width: w,
        height: h,
        copy: { title: e.name, lines: lines.splice(0, limit), footer: unit.serial_code },
      });
  }
  return tiles;
}
