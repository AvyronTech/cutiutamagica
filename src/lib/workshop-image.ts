import type { WorkshopCrop } from "./workshop";

export type WorkshopPhotoPreview = { blob: Blob; url: string; crop: WorkshopCrop };

export function imageDimensions(bytes: Uint8Array, mime: string) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let width = 0,
    height = 0;
  if (
    mime === "image/png" &&
    bytes.length >= 33 &&
    [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v) &&
    view.getUint32(8) === 13 &&
    view.getUint32(12) === 0x49484452
  ) {
    width = view.getUint32(16);
    height = view.getUint32(20);
  } else if (mime === "image/jpeg" && bytes[0] === 255 && bytes[1] === 216) {
    let i = 2;
    while (i + 9 < bytes.length && bytes[i++] === 255) {
      while (bytes[i] === 255) i++;
      const marker = bytes[i++];
      if (marker === 0xda || marker === 0xd9 || i + 2 > bytes.length) break;
      const len = view.getUint16(i);
      if (len < 2 || i + len > bytes.length) break;
      if ([192, 193, 194].includes(marker) && len >= 8) {
        height = view.getUint16(i + 3);
        width = view.getUint16(i + 5);
        break;
      }
      i += len;
    }
  }
  if (!width || !height || width > 12000 || height > 12000 || width * height > 32_000_000)
    throw new Error("Alege o fotografie JPEG sau PNG de cel mult 32 megapixeli.");
  return { width, height };
}
