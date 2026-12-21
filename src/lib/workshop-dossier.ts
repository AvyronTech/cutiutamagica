import type { WorkshopCrop } from "./workshop";
import type { WorkshopProfile } from "./workshop";
import { narrativeTiles } from "./workshop-copy";
export { guideText } from "./workshop-copy";
import { printSheets, type PrintTile, type PrintProfile } from "./workshop-print";
import { zipSync, strToU8 } from "fflate";
export type UnitSnapshot = {
  standard?: number;
  measured?: number;
  version?: number;
  draftRevision?: number | null;
  approvalId?: string;
  approvedAt?: string;
  insideCrop?: WorkshopCrop | null;
  outsideCrop?: WorkshopCrop | null;
  printProfiles?: PrintProfile[];
  body: string;
  insideDesign?: string;
  outsideDesign?: string;
  designs?: { id: string; url: string; name: string }[];
  product: string;
  finish: string;
  melody: string;
  profile: WorkshopProfile;
  inside: string | null;
  outside: string | null;
  original: string | null;
  insideBrief: string;
  outsideBrief: string;
  guide: {
    title: string;
    story: string;
    use: string;
    care: string;
    safety: string;
    version: number;
  } | null;
  sku?: string;
  internalCode?: string;
  extras: {
    sku?: string;
    code?: string;
    id: string;
    name: string;
    price: number;
    instruction?: string;
  }[];
  total: number;
};
export type WorkshopUnit = {
  priority?: number;
  id: string;
  serial_code: string;
  public_token: string;
  order_number: string;
  unit: number;
  snapshot: string;
  stage: string;
  previous: number;
  docRevision: number;
  archive?: string;
  printNote?: string;
  printState?: string;
  processedInside?: string;
  processedOutside?: string;
  certificate?: string;
  issued?: string;
};
const raster = async (c: HTMLCanvasElement) =>
  new Uint8Array(
    await (
      await new Promise<Blob>((ok, no) =>
        c.toBlob((b) => (b ? ok(b) : no(Error("Export indisponibil."))), "image/png"),
      )
    ).arrayBuffer(),
  );
async function cover(url: string, w: number, h: number) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = Math.ceil((w / 25.4) * 300);
  c.height = Math.ceil((h / 25.4) * 300);
  const scale = Math.max(c.width / img.width, c.height / img.height);
  c.getContext("2d")!.drawImage(
    img,
    (c.width - img.width * scale) / 2,
    (c.height - img.height * scale) / 2,
    img.width * scale,
    img.height * scale,
  );
  return raster(c);
}
async function prepareDossier(unit: WorkshopUnit) {
  const s = JSON.parse(unit.snapshot) as UnitSnapshot;
  if (s.measured === 0 || (s.standard && !s.measured))
    throw Error("Profilul fizic al acestui exemplar necesită măsurare.");
  const p = s.profile,
    files: Record<string, Uint8Array> = {},
    tiles: PrintTile[] = [];
  const fetchBytes = async (path: string) => {
    const r = await fetch(path, { credentials: "same-origin" });
    if (!r.ok) throw Error("Un material este indisponibil.");
    return new Uint8Array(await r.arrayBuffer());
  };
  const prefix = unit.serial_code + "-" + unit.order_number;
  for (const [side, id, processed, designId, width, height] of [
    ["interior", s.inside, unit.processedInside, s.insideDesign, p.innerWidth, p.innerDepth],
    ["exterior", s.outside, unit.processedOutside, s.outsideDesign, p.outerWidth, p.outerDepth],
  ] as const) {
    const design = s.designs?.find((d) => d.id === designId);
    let image: Uint8Array | undefined;
    if (processed || id)
      image = await fetchBytes("/api/v1/admin/workshop/images/" + (processed || id));
    else if (design) image = await cover(design.url, width, height);
    if (!image) continue;
    files[side + ".png"] = image;
    if (processed || !s.extras.some((e) => e.id === "studio-restore") || side !== "interior")
      tiles.push({
        type: "image",
        id: prefix + " " + side,
        material: "photo",
        width,
        height,
        image,
      });
  }
  // Label dimensions must fit the measured printable area; use separately approved label measurements for final mounting.
  const brand = await fetchBytes("/icon-192.png");
  const labelWidth = p.labelWidth,
    labelHeight = p.labelHeight;
  if (!labelWidth || !labelHeight) throw Error("Măsoară suprafața etichetei înainte de export.");
  tiles.push(
    {
      id: prefix + " marca",
      material: "label",
      width: labelWidth,
      height: labelHeight,
      type: "brand",
      labelStyle: p,
    },
    {
      id: prefix + " ID",
      material: "label",
      width: labelWidth,
      height: labelHeight,
      type: "identity",
      labelStyle: p,
      label: unit.serial_code,
      url: "https://cutiutamagica.eu/magic-id/" + unit.public_token,
    },
  );
  if (s.original)
    files["original-restaurare.png"] = await fetchBytes(
      "/api/v1/admin/workshop/images/" + s.original,
    );
  tiles.push(...narrativeTiles(unit, s));

  files["fisa-atelier.txt"] = strToU8(
    [
      unit.order_number,
      unit.serial_code,
      s.product,
      s.finish,
      s.melody,
      "Interior: " + s.insideBrief,
      "Exterior: " + s.outsideBrief,
      ...s.extras.map((e) => e.name + (e.instruction ? " · " + e.instruction : "")),
      s.profile.assembly ?? "",
      s.profile.adhesive ? "Adeziv: " + s.profile.adhesive : "",
      s.guide ? "Ghid v" + s.guide.version : "Ghid nespecificat",
      !unit.processedInside && s.extras.some((e) => e.id === "studio-restore")
        ? "Pregătire grafică: restaurează originalul înainte de imprimare."
        : "",
    ]
      .filter(Boolean)
      .join("\n"),
  );
  return { files, tiles, brand, profiles: s.printProfiles ?? [] };
}
export async function unitFiles(unit: WorkshopUnit) {
  const { files, tiles, brand, profiles } = await prepareDossier(unit);
  for (const [material, pdf] of await printSheets(tiles, brand, 10, profiles)) {
    const path =
      "/api/v1/admin/workshop/documents/" + unit.id + "/" + unit.docRevision + "/" + material;
    let r = await fetch(path, { credentials: "same-origin" });
    if (r.status === 404)
      r = await fetch(path, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "content-type": "application/pdf" },
        body: new Uint8Array(pdf),
      });
    if (!r.ok) throw Error("Documentul nu a putut fi arhivat. Reîncarcă fișa exemplarului.");
    files[material + ".pdf"] = new Uint8Array(await r.arrayBuffer());
  }
  return files;
}
export async function dossierZip(unit: WorkshopUnit) {
  return zipSync(await unitFiles(unit), { level: 1 });
}
export async function batchZip(units: WorkshopUnit[]) {
  const groups = new Map<
    string,
    { tiles: PrintTile[]; brand: Uint8Array; profiles: PrintProfile[] }
  >();
  for (const unit of units) {
    const { tiles, brand, profiles } = await prepareDossier(unit);
    for (const tile of tiles) {
      const profile = profiles.find((p) => p.material === tile.material),
        key = tile.material + "-v" + (profile?.version ?? 0);
      const group = groups.get(key) ?? { tiles: [], brand, profiles };
      group.tiles.push(tile);
      groups.set(key, group);
    }
  }
  const files: Record<string, Uint8Array> = {};
  for (const [key, g] of groups) {
    for (const pdf of (await printSheets(g.tiles, g.brand, 10, g.profiles)).values())
      files[key + ".pdf"] = pdf;
  }
  return zipSync(files, { level: 1 });
}
