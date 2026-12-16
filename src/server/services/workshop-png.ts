import { imageDimensions } from "@/lib/workshop-image";
import { reviewFailure } from "../review-accounts";
const invalid = () => reviewFailure("Fișierul nu este o fotografie PNG validă.", 422);
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value >>> 0;
});
function crc(bytes: Uint8Array) {
  let n = 0xffffffff;
  for (const byte of bytes) n = (n >>> 8) ^ crcTable[(n ^ byte) & 255];
  return (n ^ 0xffffffff) >>> 0;
}
export async function sanitizeWorkshopPng(buffer: Uint8Array<ArrayBuffer>) {
  let dimensions;
  try {
    dimensions = imageDimensions(buffer, "image/png");
  } catch {
    throw invalid();
  }
  const { width, height } = dimensions;
  if (width * height > 6_000_000 || buffer.length > 8 * 1024 * 1024)
    throw reviewFailure("Imagine prea mare.", 413);
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength),
    kept = [buffer.subarray(0, 8)],
    compressed: Uint8Array<ArrayBuffer>[] = [];
  let i = 8,
    ended = false,
    channels = 0,
    chunks = 0,
    closedImageData = false;
  while (i + 12 <= buffer.length) {
    if (++chunks > 1024) throw invalid();
    const n = view.getUint32(i);
    if (n > buffer.length - i - 12) throw invalid();
    const chunk = buffer.subarray(i + 4, i + 8 + n),
      type = String.fromCharCode(...chunk.subarray(0, 4));
    if (!/^[A-Za-z]{2}[A-Z][A-Za-z]$/.test(type)) throw invalid();
    if (compressed.length && type !== "IDAT") closedImageData = true;
    if (crc(chunk) !== view.getUint32(i + 8 + n)) throw invalid();
    if (i === 8 && type !== "IHDR") throw invalid();
    if (type === "IHDR") {
      if (
        i !== 8 ||
        n !== 13 ||
        chunk[12] !== 8 ||
        ![2, 6].includes(chunk[13]) ||
        chunk[14] ||
        chunk[15] ||
        chunk[16]
      )
        throw invalid();
      channels = chunk[13] === 2 ? 3 : 4;
    } else if (type === "IDAT") {
      if (closedImageData) throw invalid();
      compressed.push(chunk.subarray(4));
    } else if (type === "IEND") {
      if (n || i + 12 !== buffer.length || !compressed.length) throw invalid();
      ended = true;
    } else if (type[0] === type[0].toUpperCase()) throw invalid();
    if (["IHDR", "IDAT", "IEND"].includes(type)) kept.push(buffer.subarray(i, i + n + 12));
    i += 12 + n;
  }
  if (!ended) throw invalid();
  const stream = new Blob(compressed).stream().pipeThrough(new DecompressionStream("deflate"));
  const read = stream.getReader();
  const stride = 1 + width * channels;
  let bytes = 0;
  try {
    while (true) {
      const { value, done } = await read.read();
      if (done) break;
      if (bytes + value.length > height * stride) throw invalid();
      for (let pos = (stride - (bytes % stride)) % stride; pos < value.length; pos += stride)
        if (value[pos] > 4) throw invalid();
      bytes += value.length;
    }
  } catch {
    void read.cancel().catch(() => {});
    throw invalid();
  }
  if (bytes !== height * stride) throw invalid();
  return { ...dimensions, blob: new Blob(kept, { type: "image/png" }) };
}
