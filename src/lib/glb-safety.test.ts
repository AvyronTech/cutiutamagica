import { describe, it, expect } from "vitest";
import { inspectProductGlb } from "./glb-safety";
function glb(overrides: Record<string, unknown> = {}) {
  const raw = new TextEncoder().encode(
    JSON.stringify({
      asset: { version: "2.0" },
      nodes: [{}],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      accessors: [{ count: 24 }],
      buffers: [{ byteLength: 8 }],
      ...overrides,
    }),
  );
  const size = Math.ceil(raw.length / 4) * 4;
  const bytes = new Uint8Array(20 + size);
  bytes.fill(32, 20);
  bytes.set(raw, 20);
  const header = new DataView(bytes.buffer);
  header.setUint32(0, 0x46546c67, true);
  header.setUint32(4, 2, true);
  header.setUint32(8, bytes.length, true);
  header.setUint32(12, size, true);
  header.setUint32(16, 0x4e4f534a, true);
  return bytes.buffer;
}
describe("product GLB isolation", () => {
  it("accepts a bounded self-contained model", () => {
    expect(inspectProductGlb(glb())).toMatchObject({ nodes: 1, meshes: 1, vertices: 24 });
  });
  it.each([
    { images: [{ uri: "https://external.invalid/customer-tracking.png" }] },
    { buffers: [{ uri: "https://external.invalid/geometry.bin", byteLength: 8 }] },
    { images: [{ uri: "data:image/png;base64,abc" }] },
  ])("rejects external or URI-based resources %j", (overrides) => {
    expect(() => inspectProductGlb(glb(overrides))).toThrow();
  });
  it("rejects malformed length and unsupported decoder extensions", () => {
    const bytes = glb();
    new DataView(bytes).setUint32(8, 1, true);
    expect(() => inspectProductGlb(bytes)).toThrow();
    expect(() =>
      inspectProductGlb(glb({ extensionsRequired: ["KHR_draco_mesh_compression"] })),
    ).toThrow();
  });
  it("rejects geometry and node counts that can overwhelm mobile devices", () => {
    expect(() =>
      inspectProductGlb(glb({ nodes: Array.from({ length: 501 }, () => ({})) })),
    ).toThrow();
    expect(() => inspectProductGlb(glb({ accessors: [{ count: 900000 }] }))).toThrow();
  });
});
