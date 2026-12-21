import { describe, expect, it } from "vitest";
import {
  assemblyChapterAt,
  assemblyCompleteAt,
  assemblyLidAngle,
  assemblyPieceAt,
  assemblyProgress,
  assemblySequence,
  universalAssemblyProfile,
} from "./assembly-profiles";

describe("music box assembly", () => {
  it("seats the base and each wall before starting the next piece", () => {
    const order = ["base", "back", "left", "right", "front", "mechanism", "lid", "crank"] as const;
    expect(Object.keys(assemblySequence)).toEqual(order);
    let seatedAt = -1;
    for (const id of order) {
      const piece = assemblySequence[id];
      expect(piece.start).toBeGreaterThan(seatedAt);
      expect(assemblyPieceAt(piece.start)).toBe(piece);
      expect(assemblyProgress(piece.start, piece.start, piece.end)).toBe(0);
      expect(assemblyProgress(piece.end, piece.start, piece.end)).toBe(1);
      seatedAt = piece.end;
    }
    expect(assemblyCompleteAt).toBeGreaterThan(seatedAt);
  });

  it("moves through the chapters at the piece boundaries", () => {
    expect(assemblyChapterAt(assemblySequence.front.end)).toBe(0);
    expect(assemblyChapterAt(assemblySequence.mechanism.start)).toBe(1);
    expect(assemblyChapterAt(assemblySequence.lid.start)).toBe(2);
    expect(assemblyChapterAt(assemblySequence.crank.start)).toBe(3);
    expect(assemblyChapterAt(assemblyCompleteAt)).toBe(4);
  });

  it("opens on the seated universal pivot and closes and reopens after the crank is fitted", () => {
    const { opening } = universalAssemblyProfile;
    expect(Math.abs(assemblyLidAngle(assemblySequence.lid.end, opening))).toBe(0);
    expect(assemblyLidAngle(assemblyCompleteAt, opening)).toBeLessThan(-Math.PI / 2);
    expect(Math.abs(assemblyLidAngle(0.94, opening))).toBe(0);
    expect(assemblyLidAngle(1, opening)).toBeCloseTo((-opening * Math.PI) / 180);
  });
});
