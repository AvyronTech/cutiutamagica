import { z } from "zod";
import { workshopFallingMechanismSlug } from "./melody-title";

export const profileShape = z
  .object({
    width: z.number().min(15).max(400),
    depth: z.number().min(15).max(400),
    height: z.number().min(8).max(250),
    wall: z.number().min(0.5).max(25),
    lid: z.number().min(0.5).max(30),
    innerWidth: z.number().positive().max(400),
    innerDepth: z.number().positive().max(400),
    outerWidth: z.number().positive().max(400),
    outerDepth: z.number().positive().max(400),
    labelWidth: z.number().min(20).max(190).optional(),
    labelHeight: z.number().min(12).max(120).optional(),
    labelMessage: z.string().trim().max(55).optional(),
    labelQrSide: z.enum(["left", "right"]).optional(),
    labelInk: z.enum(["walnut", "navy", "black"]).optional(),
    labelFont: z.enum(["serif", "sans"]).optional(),
    corners: z.number().min(0).max(10).optional(),
    roughness: z.number().min(0.2).max(1).optional(),
    crankSide: z.enum(["left", "right"]).optional(),
    material: z.string().max(120).optional(),
    hinge: z.string().max(120).optional(),
    adhesive: z.string().max(200).optional(),
    assembly: z.string().max(800).optional(),
    tolerance: z.number().min(0).max(5).optional(),
    weight: z.number().positive().max(3000).optional(),
    opening: z.number().min(60).max(150),
    tone: z.string().regex(/^#[0-9a-f]{6}$/i),
    finish: z.string().trim().min(1).max(80),
  })
  .strict()
  .refine(
    (p) =>
      p.wall * 2 < Math.min(p.width, p.depth) &&
      p.lid + p.wall < p.height &&
      p.innerWidth <= p.width &&
      p.outerWidth <= p.width &&
      p.innerDepth <= p.depth &&
      p.outerDepth <= p.depth,
    "Suprafețele și grosimile trebuie să încapă în corp.",
  );
export type WorkshopProfile = z.infer<typeof profileShape>;
export type WorkshopBody = {
  slug: string;
  name: string;
  version: number;
  measured: number;
  available: number;
  profile: WorkshopProfile;
};
export type WorkshopMechanism = {
  body: string;
  slug: string;
  title: string;
  verified: number;
  available: number;
  auditionUrl?: string | null;
};
// Keep the original mechanism when already fitted. For another body use
// a spare first, so that a complete box is not reserved as a donor.
export function workshopMelodyOptions(
  compatible: WorkshopMechanism[],
  body: string,
  saved?: string,
) {
  const spare = compatible.find((m) => m.slug === workshopFallingMechanismSlug);
  const fitted = compatible.find((m) => m.slug === "kitten");
  if (!spare || !fitted || spare.title !== fitted.title) return compatible;
  const useFitted =
    saved === fitted.slug ||
    (saved !== spare.slug && fitted.available && (body === fitted.slug || !spare.available));
  return compatible.filter((m) => m !== (useFitted ? spare : fitted));
}
export type WorkshopExtra = {
  bodies?: string | null;
  id: string;
  name: string;
  description: string;
  price: number;
  status: string;
};
export type WorkshopCatalog = {
  unprofiled?: { slug: string; name: string }[];
  designs: import("@/components/workshop/DesignPicker").DesignOption[];
  editions: { id: string; name: string; design_id: string; body: string; maximum: number }[];
  bodies: WorkshopBody[];
  mechanisms: WorkshopMechanism[];
  extras: WorkshopExtra[];
  base: number;
};
export const profileFields = {
  width: "Lățime corp",
  depth: "Adâncime corp",
  height: "Înălțime închisă",
  wall: "Grosime pereți",
  lid: "Grosime capac",
  innerWidth: "Lățime imagine interioară",
  innerDepth: "Înălțime imagine interioară",
  outerWidth: "Lățime imagine exterioară",
  outerDepth: "Înălțime imagine exterioară",
  labelWidth: "Lățime etichetă",
  labelHeight: "Înălțime etichetă",
  opening: "Deschidere maximă",
} as const;
export type Crop = { x: number; y: number; zoom: number; angle: number };
export const initialCrop: Crop = { x: 0, y: 0, zoom: 1, angle: 0 };
export function cropGeometry(width: number, height: number, w: number, h: number, crop: Crop) {
  const turn = ((crop.angle % 180) + 180) % 180 === 90;
  const sourceW = turn ? height : width,
    sourceH = turn ? width : height;
  const scale = Math.max(w / sourceW, h / sourceH) * crop.zoom;
  return {
    scale,
    dx: ((sourceW * scale - w) * crop.x) / 2,
    dy: ((sourceH * scale - h) * crop.y) / 2,
  };
}
export function effectivePpi(width: number, height: number, wMm: number, hMm: number, crop: Crop) {
  return 25.4 / cropGeometry(width, height, wMm, hMm, crop).scale;
}
export type WorkshopCrop = Crop & { sourceWidth: number; sourceHeight: number };
export function workshopCropSize(crop: WorkshopCrop, widthMm: number, heightMm: number) {
  const ratio = widthMm / heightMm;
  const sourcePixels =
    widthMm / cropGeometry(crop.sourceWidth, crop.sourceHeight, widthMm, heightMm, crop).scale;
  const width = Math.max(
    1,
    Math.floor(Math.min(sourcePixels, 1800, 1800 * ratio, Math.sqrt(2_000_000 * ratio))),
  );
  return { width, height: Math.max(1, Math.round(width / ratio)) };
}

export function workshopTotal(base: number, extras: WorkshopExtra[], ids: string[]) {
  return base + extras.filter((e) => ids.includes(e.id)).reduce((n, e) => n + e.price, 0);
}

export { workshopMelodyTitle } from "./melody-title";
