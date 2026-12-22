// Demonstration proportions inspired by the common construction of the atelier boxes.
// This profile is independent of every catalog SKU and finish.
export const universalAssemblyProfile = {
  dimensions: [6.5, 5, 3.6],
  finish: 0x9b6940,
  ply: 0x392215,
  lid: 0.3,
  inset: 0.24,
  opening: 105,
  tab: true,
} as const;

export type AssemblyProfile = typeof universalAssemblyProfile;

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
