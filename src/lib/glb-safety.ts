/** Self-contained glTF only: no external buffers, textures, scripts or decoder URLs. */
export const MAX_PRODUCT_GLB_BYTES = 20_000_000;
type GlbJson = {
  asset?: { version?: string };
  nodes?: unknown[];
  meshes?: Array<{ primitives?: Array<{ attributes?: { POSITION?: number }; indices?: number }> }>;
  accessors?: Array<{ count?: number }>;
  images?: Array<{ uri?: string; bufferView?: number; mimeType?: string }>;
  bufferViews?: Array<{ buffer?: number; byteOffset?: number; byteLength?: number }>;
  buffers?: Array<{ uri?: string; byteLength?: number }>;
  extensionsRequired?: string[];
  textures?: unknown[];
};
export function inspectProductGlb(buffer: ArrayBuffer) {
  if (buffer.byteLength < 28 || buffer.byteLength > MAX_PRODUCT_GLB_BYTES)
    throw new Error("Modelul 3D depășește limitele permise.");
  const view = new DataView(buffer);
  if (
    view.getUint32(0, true) !== 0x46546c67 ||
    view.getUint32(4, true) !== 2 ||
    view.getUint32(8, true) !== buffer.byteLength
  )
    throw new Error("Fișierul nu este un model GLB 2.0 valid.");
  const length = view.getUint32(12, true);
  if (
    length > 2_000_000 ||
    length + 20 > buffer.byteLength ||
    view.getUint32(16, true) !== 0x4e4f534a
  )
    throw new Error("Structura modelului 3D nu este validă.");
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length))) as GlbJson;
  if (
    json.asset?.version !== "2.0" ||
    !Array.isArray(json.nodes) ||
    json.nodes.length > 500 ||
    !Array.isArray(json.meshes) ||
    json.meshes.length > 250
  )
    throw new Error("Modelul 3D are o structură neacceptată.");
  if (
    (json.images?.length ?? 0) > 24 ||
    (json.textures?.length ?? 0) > 32 ||
    json.images?.some((i) => i.uri != null) ||
    json.buffers?.some((b) => b.uri != null) ||
    json.buffers?.some(
      (b) => !Number.isFinite(b.byteLength) || b.byteLength! > MAX_PRODUCT_GLB_BYTES,
    )
  )
    throw new Error("Modelul trebuie să includă texturile și geometria în același fișier.");
  const allowed = new Set([
    "KHR_materials_unlit",
    "KHR_texture_transform",
    "KHR_materials_clearcoat",
    "KHR_materials_ior",
    "KHR_materials_specular",
  ]);
  if (json.extensionsRequired?.some((extension) => !allowed.has(extension)))
    throw new Error("Modelul folosește o extensie 3D neacceptată.");
  const binaryStart = 20 + length;
  for (const image of json.images ?? []) {
    const chunk = image.bufferView == null ? null : json.bufferViews?.[image.bufferView];
    const start = binaryStart + 8 + (chunk?.byteOffset ?? 0);
    const imageLength = chunk?.byteLength ?? 0;
    if (
      !chunk ||
      chunk.buffer !== 0 ||
      !Number.isInteger(imageLength) ||
      imageLength < 24 ||
      !Number.isInteger(start) ||
      start < binaryStart + 8 ||
      start + imageLength > buffer.byteLength ||
      binaryStart + 8 > buffer.byteLength ||
      view.getUint32(binaryStart + 4, true) !== 0x004e4942
    )
      throw new Error("Textura modelului nu este validă.");
    const bytes = new Uint8Array(buffer, start, imageLength);
    let width = 0,
      height = 0;
    if (image.mimeType === "image/png" && bytes[0] === 0x89 && bytes[1] === 0x50) {
      const header = new DataView(buffer, start, imageLength);
      width = header.getUint32(16);
      height = header.getUint32(20);
    } else if (image.mimeType === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8) {
      let offset = 2;
      while (offset + 9 < imageLength) {
        if (bytes[offset++] !== 0xff) break;
        while (bytes[offset] === 0xff) offset++;
        const marker = bytes[offset++];
        if (marker === 0xda || marker === 0xd9) break;
        const size = (bytes[offset] << 8) | bytes[offset + 1];
        if (size < 2) break;
        if (
          [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(
            marker,
          )
        ) {
          height = (bytes[offset + 3] << 8) | bytes[offset + 4];
          width = (bytes[offset + 5] << 8) | bytes[offset + 6];
          break;
        }
        offset += size;
      }
    }
    if (!width || !height || width > 4096 || height > 4096 || width * height > 16_000_000)
      throw new Error("Textura modelului depășește rezoluția permisă.");
  }
  let vertices = 0;
  for (const mesh of json.meshes)
    for (const primitive of mesh.primitives ?? []) {
      const index = primitive.attributes?.POSITION;
      const count = index == null ? 0 : json.accessors?.[index]?.count;
      if (!Number.isInteger(count) || count! < 0)
        throw new Error("Geometria modelului este invalidă.");
      vertices += count!;
    }
  if (vertices > 800_000)
    throw new Error("Modelul este prea complex pentru previzualizarea mobilă.");
  return {
    nodes: json.nodes.length,
    meshes: json.meshes.length,
    vertices,
    bytes: buffer.byteLength,
  };
}
