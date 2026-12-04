import { PDFDocument, StandardFonts, rgb, type PDFPage, type PDFImage } from "pdf-lib";
import qrcode from "qrcode-generator";

export const mm = (value: number) => (value * 72) / 25.4;
const ink = rgb(0.16, 0.12, 0.1);
function rule(page: PDFPage, x: number, y: number, x2: number, y2: number, thickness = 0.5) {
  page.drawLine({
    start: { x: mm(x), y: mm(y) },
    end: { x: mm(x2), y: mm(y2) },
    thickness,
    color: ink,
  });
}
export async function calibrationPdf() {
  const doc = await PDFDocument.create();
  doc.setTitle("Canon PIXMA TS705a - calibrare A4");
  const page = doc.addPage([mm(210), mm(297)]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const title = (value: string, x: number, y: number, size = 10) =>
    page.drawText(value, { x: mm(x), y: mm(y), size, font, color: ink });
  title("CUTIUTA MAGICA", 18, 269, 10);
  title("Calibrare de atelier", 18, 250, 27);
  title("Canon PIXMA TS705a   /   A4   /   100% - Actual Size", 18, 239);
  title("Tipariti fara scalare. Masurati intre repere, pe ambele axe.", 18, 226);
  rule(page, 30, 192, 130, 192);
  rule(page, 30, 192, 30, 92);
  for (let i = 0; i <= 100; i++) {
    const length = i % 10 === 0 ? 4 : i % 5 === 0 ? 3 : 1.6;
    rule(page, 30 + i, 192, 30 + i, 192 + length);
    rule(page, 30, 192 - i, 30 - length, 192 - i);
  }
  title("100 mm", 72, 200);
  title("100 mm", 35, 142);
  page.drawRectangle({
    x: mm(70),
    y: mm(127),
    width: mm(50),
    height: mm(50),
    borderWidth: 0.5,
    borderColor: ink,
  });
  page.drawCircle({ x: mm(95), y: mm(152), size: mm(12.5), borderColor: ink, borderWidth: 0.5 });
  title("Patrat 50 x 50 mm   /   cerc 25 mm", 70, 118);
  title("Suport _______________________   Data ___________________", 18, 67);
  title("Masurat X __________ mm     Y __________ mm     Operator __________________", 18, 54);
  title("Pastrati aceasta proba pentru profilul de suport verificat.", 18, 30);
  return doc.save();
}
export type PrintTile = {
  id: string;
  material: "photo" | "label" | "paper" | "card";
  width: number;
  height: number;
  type: "image" | "brand" | "identity";
  image?: Uint8Array;
  url?: string;
  label?: string;
};
export function qrModules(url: string) {
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  return qr;
}
function drawQr(page: PDFPage, url: string, x: number, y: number, size: number) {
  const qr = qrModules(url),
    count = qr.getModuleCount(),
    unit = size / (count + 8);
  page.drawRectangle({
    x: mm(x),
    y: mm(y),
    width: mm(size),
    height: mm(size),
    color: rgb(1, 1, 1),
  });
  for (let row = 0; row < count; row++)
    for (let col = 0; col < count; col++)
      if (qr.isDark(row, col))
        page.drawRectangle({
          x: mm(x + (col + 4) * unit),
          y: mm(y + (count + 3 - row) * unit),
          width: mm(unit) + 0.006,
          height: mm(unit) + 0.006,
          color: rgb(0, 0, 0),
        });
}
export async function printSheets(tiles: PrintTile[], logo?: Uint8Array, margin = 10) {
  if (!Number.isFinite(margin) || margin < 3 || margin > 40) throw Error("Margine A4 invalidă.");
  const result = new Map<string, Uint8Array>();
  for (const material of new Set(tiles.map((t) => t.material))) {
    const pdf = await PDFDocument.create();
    pdf.setTitle("Cutiuta Magica - " + material);
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const brandLogo = logo ? await pdf.embedPng(logo) : null;
    let page = pdf.addPage([mm(210), mm(297)]),
      x = margin,
      top = 297 - margin,
      rowHeight = 0;
    for (const t of tiles.filter((item) => item.material === material)) {
      if (
        !Number.isFinite(t.width) ||
        !Number.isFinite(t.height) ||
        t.width < 4 ||
        t.height < 4 ||
        t.width > 210 - margin * 2 ||
        t.height + 5 > 297 - margin * 2
      )
        throw Error("Format incompatibil cu A4.");
      if (x + t.width > 210 - margin) {
        x = margin;
        top -= rowHeight + 9;
        rowHeight = 0;
      }
      if (top - t.height - 5 < margin) {
        page = pdf.addPage([mm(210), mm(297)]);
        x = margin;
        top = 297 - margin;
        rowHeight = 0;
      }
      const y = top - t.height;
      if (t.type === "image") {
        if (!t.image) throw Error("Imagine lipsă.");
        const img = await pdf.embedPng(t.image);
        if (Math.abs(img.width / img.height / (t.width / t.height) - 1) > 0.01)
          throw Error("Decupajul nu corespunde profilului.");
        page.drawImage(img, { x: mm(x), y: mm(y), width: mm(t.width), height: mm(t.height) });
      } else {
        const url = t.type === "brand" ? "https://cutiutamagica.eu/" : t.url;
        if (!url || !/^https:\/\/cutiutamagica\.eu\/(?:magic-id\/[a-f0-9]{32})?$/.test(url))
          throw Error("Destinație QR invalidă.");
        const side = Math.min(t.height - 2, t.width * 0.48);
        if (side / (qrModules(url).getModuleCount() + 8) < 0.4)
          throw Error("QR prea mic pentru profil.");
        drawQr(page, url, x + 1, y + (t.height - side) / 2, side);
        const tx = x + side + 2,
          available = t.width - side - 3;
        if (brandLogo && t.type === "brand") {
          const sz = Math.min(available, t.height * 0.46);
          page.drawImage(brandLogo, {
            x: mm(tx),
            y: mm(y + t.height * 0.37),
            width: mm(sz),
            height: mm(sz),
          });
        }
        const line = t.type === "brand" ? "cutiutamagica.eu" : (t.label ?? "Magic ID");
        page.drawText(line, {
          x: mm(tx),
          y: mm(y + t.height * 0.2),
          font,
          size: Math.min(8, mm(available) / font.widthOfTextAtSize(line, 1)),
          color: ink,
        });
      }
      for (const xx of [x, x + t.width])
        for (const yy of [y, top]) {
          rule(page, xx + (xx === x ? -1 : 1) * 0.5, yy, xx + (xx === x ? -1 : 1) * 2, yy);
          rule(page, xx, yy + (yy === y ? -1 : 1) * 0.5, xx, yy + (yy === y ? -1 : 1) * 2);
        }
      page.drawText(t.id.replace(/[^A-Za-z0-9./ _-]/g, "").slice(0, 42), {
        x: mm(x),
        y: mm(y - 3),
        font,
        size: 6,
        color: ink,
      });
      x += t.width + 5;
      rowHeight = Math.max(rowHeight, t.height);
    }
    result.set(material, await pdf.save());
  }
  return result;
}
