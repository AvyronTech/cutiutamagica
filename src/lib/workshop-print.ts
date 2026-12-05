import { PDFDocument, StandardFonts, rgb, type PDFPage, type PDFImage } from "pdf-lib";
import { workshopText } from "./workshop-copy";
import { pushGraphicsState, popGraphicsState, rectangle, clip, endPath } from "pdf-lib";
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
  type: "image" | "brand" | "identity" | "guide" | "certificate";
  image?: Uint8Array;
  url?: string;
  copy?: { title: string; lines: string[]; footer: string };
  labelStyle?: Pick<
    import("./workshop").WorkshopProfile,
    "labelQrSide" | "labelMessage" | "labelInk" | "labelFont"
  >;
  crop?: boolean;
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
export type PrintProfile = {
  material: string;
  version: number;
  margin_mm: number;
  scale_x: number;
  scale_y: number;
  orientation: "portrait" | "landscape";
  quality: string;
  verified: number;
};
export async function printSheets(
  tiles: PrintTile[],
  logo?: Uint8Array,
  defaultMargin = 10,
  profiles: PrintProfile[] = [],
) {
  const margin = defaultMargin;
  if (!Number.isFinite(margin) || margin < 3 || margin > 40) throw Error("Margine A4 invalidă.");
  const result = new Map<string, Uint8Array>();
  for (const material of new Set(tiles.map((t) => t.material))) {
    const setup = profiles.find((profile) => profile.material === material);
    const sx = setup?.scale_x ?? 1,
      sy = setup?.scale_y ?? 1,
      margin = setup?.margin_mm ?? defaultMargin,
      landscape = setup?.orientation === "landscape";
    if (
      !Number.isFinite(sx) ||
      !Number.isFinite(sy) ||
      sx < 0.95 ||
      sy < 0.95 ||
      sx > 1.05 ||
      sy > 1.05 ||
      !Number.isFinite(margin) ||
      margin < 3 ||
      margin > 40
    )
      throw Error("Calibrare invalidă.");
    const paperWidth = landscape ? 297 : 210,
      paperHeight = landscape ? 210 : 297,
      w = paperWidth / sx,
      h = paperHeight / sy;
    const pdf = await PDFDocument.create();
    pdf.setTitle("Cutiuta Magica - " + material);
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const serif = await pdf.embedFont(StandardFonts.TimesRoman);
    const brandLogo = logo ? await pdf.embedPng(logo) : null;
    let page = pdf.addPage([mm(paperWidth), mm(paperHeight)]),
      x = margin,
      top = h - margin,
      rowHeight = 0;
    for (const t of tiles.filter((item) => item.material === material)) {
      if (
        !Number.isFinite(t.width) ||
        !Number.isFinite(t.height) ||
        t.width < 4 ||
        t.height < 4 ||
        t.width > w - margin * 2 ||
        t.height + 5 > h - margin * 2
      )
        throw Error("Format incompatibil cu A4.");
      if (x + t.width > w - margin) {
        x = margin;
        top -= rowHeight + 9;
        rowHeight = 0;
      }
      if (top - t.height - 5 < margin) {
        page = pdf.addPage([mm(paperWidth), mm(paperHeight)]);
        x = margin;
        top = h - margin;
        rowHeight = 0;
      }
      const y = top - t.height;
      if ((t.type === "guide" || t.type === "certificate") && t.copy) {
        const copy = t.copy;
        workshopText(page, copy.title, mm(x + 3), mm(top - 5), mm(3.1), mm(t.width - 6));
        const isCert = t.type === "certificate";
        copy.lines.forEach((v, i) =>
          workshopText(
            page,
            v,
            mm(x + 3),
            mm(top - 10 - i * 3.7),
            mm(2.7),
            mm(isCert ? t.width * 0.49 : t.width - 6),
          ),
        );
        workshopText(page, copy.footer, mm(x + 3), mm(y + 2.6), mm(2), mm(t.width - 6));
        if (isCert && t.url) {
          const side = Math.min(t.width * 0.4, t.height - 10);
          if (side / (qrModules(t.url).getModuleCount() + 8) < 0.4)
            throw Error("Certificat prea mic pentru QR.");
          drawQr(page, t.url, x + t.width - side - 2, y + 2, side);
          if (brandLogo)
            page.drawImage(brandLogo, {
              x: mm(x + t.width - 9),
              y: mm(top - 8),
              width: mm(6),
              height: mm(6),
            });
        }
      } else if (t.type === "image") {
        if (!t.image) throw Error("Imagine lipsă.");
        const img = t.image[0] === 255 ? await pdf.embedJpg(t.image) : await pdf.embedPng(t.image);
        if (!t.crop && Math.abs(img.width / img.height / (t.width / t.height) - 1) > 0.01)
          throw Error("Decupajul nu corespunde profilului.");
        page.pushOperators(
          pushGraphicsState(),
          rectangle(mm(x), mm(y), mm(t.width), mm(t.height)),
          clip(),
          endPath(),
        );
        const factor = Math.max(t.width / img.width, t.height / img.height),
          iw = t.crop ? img.width * factor : t.width,
          ih = t.crop ? img.height * factor : t.height;
        page.drawImage(img, {
          x: mm(x + (t.width - iw) / 2),
          y: mm(y + (t.height - ih) / 2),
          width: mm(iw),
          height: mm(ih),
        });
        page.pushOperators(popGraphicsState());
      } else {
        const url = t.type === "brand" ? "https://cutiutamagica.eu/" : t.url;
        if (!url || !/^https:\/\/cutiutamagica\.eu\/(?:magic-id\/[a-f0-9]{32})?$/.test(url))
          throw Error("Destinație QR invalidă.");
        const side = Math.min(t.height - 2, t.width * 0.48);
        if (side / (qrModules(url).getModuleCount() + 8) < 0.4)
          throw Error("QR prea mic pentru profil.");
        const right = t.labelStyle?.labelQrSide === "right";
        drawQr(page, url, right ? x + t.width - side - 1 : x + 1, y + (t.height - side) / 2, side);
        const tx = right ? x + 1 : x + side + 2,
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
        const labelFont = t.labelStyle?.labelFont === "serif" ? serif : font;
        if (t.type === "brand" && t.labelStyle?.labelMessage)
          workshopText(
            page,
            t.labelStyle.labelMessage,
            mm(tx),
            mm(y + t.height * 0.07),
            mm(1.7),
            mm(available),
          );
        page.drawText(line, {
          x: mm(tx),
          y: mm(y + t.height * 0.2),
          font: labelFont,
          size: Math.min(8, mm(available) / labelFont.widthOfTextAtSize(line, 1)),
          color:
            t.labelStyle?.labelInk === "navy"
              ? rgb(0.06, 0.13, 0.23)
              : t.labelStyle?.labelInk === "black"
                ? rgb(0, 0, 0)
                : ink,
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
    for (const sheet of pdf.getPages()) {
      sheet.scaleContent(sx, sy);
      if (!setup?.verified)
        sheet.drawText("PROBA DE ATELIER - calibrare fizica in asteptare", {
          x: mm(margin),
          y: mm(4),
          size: 7,
          font,
          color: ink,
        });
    }
    result.set(material, await pdf.save());
  }
  return result;
}
