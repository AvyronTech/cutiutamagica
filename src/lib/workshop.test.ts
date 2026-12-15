import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  cropGeometry,
  effectivePpi,
  initialCrop,
  profileShape,
  workshopCropSize,
  workshopTotal,
} from "./workshop";
import { printSheets, calibrationPdf, mm, qrModules } from "./workshop-print";
import { guideText } from "./workshop-dossier";
import { imageDimensions } from "./workshop-image";
import { sanitizeWorkshopPng } from "@/server/services/workshop-png";
import { readFileSync } from "node:fs";
describe("atelier · imprimare și imagini", () => {
  it("calculează acoperirea fără deformare, inclusiv după rotație", () => {
    expect(cropGeometry(800, 400, 40, 40, initialCrop)).toEqual({ scale: 0.1, dx: 0, dy: 0 });
    expect(cropGeometry(800, 400, 40, 40, { ...initialCrop, x: 1 })).toMatchObject({ dx: 20 });
    expect(cropGeometry(800, 400, 40, 40, { ...initialCrop, angle: 90, y: 1 })).toMatchObject({
      dy: 20,
    });
    expect(effectivePpi(300, 300, 25.4, 25.4, initialCrop)).toBeCloseTo(300);
    expect(effectivePpi(300, 300, 25.4, 25.4, { ...initialCrop, zoom: 2 })).toBeCloseTo(150);
  });
  it("păstrează detaliul fotografiei fără a depăși rezoluția sursei încadrate", () => {
    const high = workshopCropSize(
      { ...initialCrop, sourceWidth: 6000, sourceHeight: 4000 },
      55,
      41,
    );
    expect(high.width).toBeGreaterThan(1200);
    expect(high.width * high.height).toBeLessThan(2_001_000);
    const small = { ...initialCrop, sourceWidth: 410, sourceHeight: 550, angle: 90, zoom: 2 };
    expect(workshopCropSize(small, 55, 41)).toEqual({ width: 275, height: 205 });
  });
  it("respinge o suprafață mai mare decât capacul și dubla taxare", () => {
    expect(
      profileShape.safeParse({
        width: 64,
        depth: 50,
        height: 36,
        wall: 3,
        lid: 4,
        innerWidth: 55,
        innerDepth: 41,
        outerWidth: 65,
        outerDepth: 44,
        opening: 105,
        tone: "#ddaa77",
        finish: "Lemn",
      }).success,
    ).toBe(false);
    const extras = [1500, 1500, 2500, 1500].map((price, i) => ({
      price,
      id: String(i),
      status: "active",
      name: "",
      description: "",
    }));
    expect(workshopTotal(18900, extras, ["0", "1", "2", "3", "0"])).toBe(25900);
  });
  it("folosește doar variabilele permise ale ghidului", () => {
    expect(
      guideText("{{product_name}} · {{magic_id}} <script> {{constructor}}", {
        product_name: "Pisicuță",
        magic_id: "CM-test",
      }),
    ).toBe("Pisicuță · CM-test <script> ");
  });
  it("generează A4 exact în puncte și separă suporturile", async () => {
    const logo = new Uint8Array(readFileSync("public/icon-192.png"));
    const map = await printSheets(
      [
        { id: "test-1", type: "image", material: "photo", width: 32, height: 32, image: logo },
        { id: "test-2", type: "brand", material: "label", width: 48, height: 24 },
      ],
      logo,
    );
    expect([...map.keys()]).toEqual(["photo", "label"]);
    for (const pdf of [...map.values(), await calibrationPdf()]) {
      const doc = await PDFDocument.load(pdf);
      expect(doc.getPage(0).getWidth()).toBeCloseTo(mm(210));
      expect(doc.getPage(0).getHeight()).toBeCloseTo(mm(297));
    }
    expect(qrModules("https://cutiutamagica.eu/").getModuleCount()).toBeGreaterThan(20);
    await expect(
      printSheets([
        {
          id: "bad",
          type: "identity",
          material: "label",
          width: 25,
          height: 12,
          url: "https://example.test/",
        },
      ]),
    ).rejects.toThrow("QR");
  });
  it("refuză PNG trunchiat, date suplimentare, rezoluții exagerate și MIME fals", async () => {
    const source = new Uint8Array(readFileSync("public/icon-192.png"));
    expect(imageDimensions(source, "image/png")).toEqual({ width: 192, height: 192 });
    expect(() => imageDimensions(source, "image/jpeg")).toThrow();
    expect(() =>
      imageDimensions(
        Uint8Array.from(source, (x, i) => (i === 17 ? 255 : x)),
        "image/png",
      ),
    ).toThrow();
    await expect(sanitizeWorkshopPng(source.slice(0, 200))).rejects.toThrow();
    await expect(sanitizeWorkshopPng(new Uint8Array([...source, 0, 1]))).rejects.toThrow();
  });
});
