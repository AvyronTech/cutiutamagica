const surfaces = "/atelier/construction/";

// Keep the published order separate from the mesh proportions. Gallery annotations
// mix camera views, so the mesh axes and hardware cannot be treated as measurements.
export const assemblyProfiles = {
  kitten: {
    name: "Pisicuța și luna",
    dimensions: [6.4, 5, 3.6],
    catalogDimensions: [6.4, 3.6, 5],
    finish: 0xd8ae73,
    ply: 0x9a6539,
    lid: 0.29,
    inset: 0.23,
    opening: 102,
    inner: "/atelier/kitten-1.jpg",
    front: "/atelier/kitten-0.jpg",
    right: surfaces + "kitten-side.webp",
    top: surfaces + "kitten-top.webp",
    poster: "/produse/kitten/card.webp",
    tab: false,
  },
  sunshine: {
    name: "You Are My Sunshine",
    dimensions: [6.5, 5, 3.8],
    catalogDimensions: [6.5, 3.8, 5],
    finish: 0x3c2f26,
    ply: 0x9b6840,
    lid: 0.31,
    inset: 0.25,
    opening: 108,
    inner: "/atelier/sunshine-1.jpg",
    front: "/atelier/sunshine-0.jpg",
    right: surfaces + "sunshine-side.webp",
    top: surfaces + "sunshine-top.webp",
    poster: "/produse/sunshine/card.webp",
    tab: true,
  },
  halloween: {
    name: "Halloween",
    dimensions: [6.4, 5, 3.8],
    catalogDimensions: [6.4, 3.8, 5],
    finish: 0x332a27,
    ply: 0xa2653a,
    lid: 0.27,
    inset: 0.21,
    opening: 104,
    inner: surfaces + "halloween-in.webp",
    front: surfaces + "halloween-front.webp",
    right: surfaces + "halloween-side.webp",
    top: null,
    poster: "/produse/halloween/card.webp",
    tab: false,
  },
  "hp-keeper": {
    name: "Harry Potter WB",
    dimensions: [6.5, 5, 4],
    catalogDimensions: [6.5, 5, 4],
    finish: 0x352821,
    ply: 0x8e6041,
    lid: 0.32,
    inset: 0.24,
    opening: 101,
    inner: surfaces + "harry-in.webp",
    front: surfaces + "harry-front.webp",
    right: null,
    top: null,
    poster: "/produse/hp-keeper/card.webp",
    tab: false,
  },
  "got-winter": {
    name: "Winter Is Coming",
    dimensions: [6.5, 5, 4],
    catalogDimensions: [6.5, 4, 5],
    finish: 0x2d2723,
    ply: 0x825c40,
    lid: 0.34,
    inset: 0.28,
    opening: 106,
    inner: surfaces + "winter-in.webp",
    front: surfaces + "winter-front.webp",
    right: null,
    top: surfaces + "winter-top.webp",
    poster: "/produse/got-winter/card.webp",
    tab: false,
  },
} as const;

export type AssemblyModel = keyof typeof assemblyProfiles;
export type AssemblyProfile = (typeof assemblyProfiles)[AssemblyModel];

export const assemblySequence = {
  base: { start: 0, end: 0.075, label: "Baza" },
  back: { start: 0.088, end: 0.167, label: "Panoul din spate" },
  left: { start: 0.178, end: 0.256, label: "Latura stângă" },
  right: { start: 0.268, end: 0.346, label: "Latura dreaptă" },
  front: { start: 0.358, end: 0.438, label: "Panoul din față" },
  mechanism: { start: 0.459, end: 0.594, label: "Mecanismul" },
  lid: { start: 0.609, end: 0.732, label: "Capacul" },
  crank: { start: 0.753, end: 0.852, label: "Manivela" },
} as const;

export const assemblyCompleteAt = 0.867;
export const assemblyChapters = [
  assemblySequence.base.start,
  assemblySequence.mechanism.start,
  assemblySequence.lid.start,
  assemblySequence.crank.start,
  assemblyCompleteAt,
] as const;

const assemblyPieces = Object.values(assemblySequence).reverse();

export function assemblyChapterAt(progress: number) {
  for (let index = assemblyChapters.length - 1; index > 0; index--) {
    if (progress >= assemblyChapters[index]) return index;
  }
  return 0;
}

export function assemblyPieceAt(progress: number) {
  return assemblyPieces.find((piece) => progress >= piece.start) ?? assemblySequence.base;
}

export function assemblyProgress(progress: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (progress - start) / (end - start)));
  return t * t * t * (10 + t * (-15 + t * 6));
}

export function assemblyLidAngle(progress: number, opening: number) {
  const inspect = assemblyProgress(progress, assemblySequence.lid.end, 0.789);
  const close = assemblyProgress(progress, 0.878, 0.928);
  const reopen = assemblyProgress(progress, 0.951, 0.995);
  return ((inspect * (1 - close) + reopen) * -opening * Math.PI) / 180;
}
