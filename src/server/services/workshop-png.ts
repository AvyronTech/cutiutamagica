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
  const { width, height, blob } = await readPng(buffer, false);
  return { width, height, blob };
}
async function readPng(buffer: Uint8Array<ArrayBuffer>, preview: boolean) {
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
  const sampler = preview ? new PngSampler(width, height, channels) : null;
  let bytes = 0;
  try {
    while (true) {
      const { value, done } = await read.read();
      if (done) break;
      if (bytes + value.length > height * stride) throw invalid();
      for (let pos = (stride - (bytes % stride)) % stride; pos < value.length; pos += stride)
        if (value[pos] > 4) throw invalid();
      sampler?.append(value);
      bytes += value.length;
    }
  } catch {
    void read.cancel().catch(() => {});
    throw invalid();
  }
  if (bytes !== height * stride) throw invalid();
  return { ...dimensions, sampler, blob: new Blob(kept, { type: "image/png" }) };
}

// RGB/RGBA, non-interlaced, 8 bit only as enforced by readPng. Keep two rows,
// never the decoded full-size image. The output contains no original chunks.
class PngSampler {
  private row: Uint8Array;
  private previous: Uint8Array;
  private offset = 0;
  private y = 0;
  private next = 0;
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8Array<ArrayBuffer>;
  constructor(
    private sourceWidth: number,
    private sourceHeight: number,
    private channels: number,
  ) {
    const scale = Math.min(1, 96 / Math.max(sourceWidth, sourceHeight));
    this.width = Math.max(1, Math.round(sourceWidth * scale));
    this.height = Math.max(1, Math.round(sourceHeight * scale));
    this.pixels = new Uint8Array((1 + this.width * channels) * this.height);
    this.row = new Uint8Array(1 + sourceWidth * channels);
    this.previous = new Uint8Array(this.row.length);
  }
  append(chunk: Uint8Array) {
    for (let start = 0; start < chunk.length;) {
      const n = Math.min(chunk.length - start, this.row.length - this.offset);
      this.row.set(chunk.subarray(start, start + n), this.offset);
      start += n;
      this.offset += n;
      if (this.offset === this.row.length) {
        this.sample();
        this.offset = 0;
        this.y++;
        const prior = this.previous;
        this.previous = this.row;
        this.row = prior;
      }
    }
  }
  private sample() {
    const { row, previous, channels } = this;
    const filter = row[0];
    if (filter)
      for (let i = 1; i < row.length; i++) {
        const left = i > channels ? row[i - channels] : 0,
          up = previous[i];
        if (filter === 1) row[i] += left;
        else if (filter === 2) row[i] += up;
        else if (filter === 3) row[i] += (left + up) >>> 1;
        else {
          const diag = i > channels ? previous[i - channels] : 0;
          const a = Math.abs(up - diag),
            b = Math.abs(left - diag),
            c = Math.abs(left + up - 2 * diag);
          row[i] += a <= b && a <= c ? left : b <= c ? up : diag;
        }
      }
    if (this.y !== Math.floor(((this.next + 0.5) * this.sourceHeight) / this.height)) return;
    let target = this.next++ * (1 + channels * this.width) + 1;
    for (let x = 0; x < this.width; x++) {
      const start = 1 + Math.floor(((x + 0.5) * this.sourceWidth) / this.width) * channels;
      for (let c = 0; c < channels; c++) this.pixels[target++] = row[start + c];
    }
  }
}
function pngChunk(type: string, data: Uint8Array) {
  const bytes = new Uint8Array(12 + data.length);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, data.length);
  bytes.set(new TextEncoder().encode(type), 4);
  bytes.set(data, 8);
  view.setUint32(bytes.length - 4, crc(bytes.subarray(4, -4)));
  return bytes;
}
export async function workshopThumbnail(buffer: Uint8Array<ArrayBuffer>) {
  const { sampler } = await readPng(buffer, true);
  if (!sampler) throw invalid();
  const header = buffer.slice(16, 29);
  const view = new DataView(header.buffer);
  view.setUint32(0, sampler.width);
  view.setUint32(4, sampler.height);
  const stream = new Blob([sampler.pixels]).stream().pipeThrough(new CompressionStream("deflate"));
  const idat = new Uint8Array(await new Response(stream).arrayBuffer());
  return new Blob(
    [
      buffer.slice(0, 8),
      pngChunk("IHDR", header),
      pngChunk("IDAT", idat),
      pngChunk("IEND", new Uint8Array()),
    ],
    { type: "image/png" },
  );
}
