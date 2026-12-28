import { crc32, deflateSync, inflateSync } from "node:zlib";
import { expect, it } from "vitest";
import { sanitizeWorkshopPng, workshopThumbnail } from "./workshop-png";

function chunk(name: string, bytes: Uint8Array) {
  const data = Buffer.alloc(12 + bytes.length);
  data.writeUInt32BE(bytes.length);
  data.write(name, 4);
  data.set(bytes, 8);
  data.writeUInt32BE(crc32(data.subarray(4, -4)), 8 + bytes.length);
  return data;
}

it.each([3, 4])(
  "generates a bounded, metadata-free thumbnail for %i channels across PNG filters",
  async (channels) => {
    const header = Buffer.alloc(13);
    header.writeUInt32BE(384, 0);
    header.writeUInt32BE(192, 4);
    header.set([8, channels === 3 ? 2 : 6], 8);
    const stride = 1 + 384 * channels;
    const rows = Buffer.alloc(stride * 192);
    const color = [41, 122, 205, 255].slice(0, channels);
    for (let y = 0; y < 192; y++) {
      const filter = y % 5;
      rows[y * stride] = filter;
      for (let i = 0; i < stride - 1; i++) {
        const v = color[i % channels];
        rows[y * stride + 1 + i] =
          filter === 0 || (filter === 1 && i < channels)
            ? v
            : filter === 3 && i < channels
              ? v - Math.floor(v / 2)
              : 0;
      }
    }
    const input = Uint8Array.from(
      Buffer.concat([
        Buffer.from("89504e470d0a1a0a", "hex"),
        chunk("IHDR", header),
        chunk("tEXt", Buffer.from("private metadata")),
        chunk("IDAT", deflateSync(rows)),
        chunk("IEND", new Uint8Array()),
      ]),
    );
    const output = await workshopThumbnail(input);
    const bytes = new Uint8Array(await output.arrayBuffer());
    expect(await sanitizeWorkshopPng(bytes)).toMatchObject({ width: 96, height: 48 });
    expect(Buffer.from(bytes).includes("private metadata")).toBe(false);
    const pixels = inflateSync(bytes.subarray(41, bytes.length - 16));
    const line = Buffer.concat([
      Buffer.from([0]),
      Buffer.from(Array.from({ length: 96 }, () => color).flat()),
    ]);
    expect(pixels.equals(Buffer.concat(Array(48).fill(line)))).toBe(true);
    input[40] ^= 1;
    await expect(workshopThumbnail(input)).rejects.toBeDefined();
  },
);
