import { z } from "zod";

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
  profile: WorkshopProfile;
};
export type WorkshopMechanism = { body: string; slug: string; title: string; verified: number };
export type WorkshopExtra = {
  id: string;
  name: string;
  description: string;
  price: number;
  status: string;
};
export type WorkshopCatalog = {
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
export function workshopTotal(base: number, extras: WorkshopExtra[], ids: string[]) {
  return base + extras.filter((e) => ids.includes(e.id)).reduce((n, e) => n + e.price, 0);
}
