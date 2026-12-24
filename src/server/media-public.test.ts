import { describe, expect, it } from "vitest";
import { parseMediaRangeHeader, serveBundledMusicBoxAudio } from "./media-public";

describe("parseMediaRangeHeader", () => {
  it("normalizes a bounded range", () => {
    expect(parseMediaRangeHeader("bytes=10-29", 100)).toEqual({
      start: 10,
      end: 29,
      length: 20,
    });
  });

  it("normalizes suffix ranges", () => {
    expect(parseMediaRangeHeader("bytes=-25", 100)).toEqual({
      start: 75,
      end: 99,
      length: 25,
    });
  });

  it("normalizes open-ended and oversized ranges", () => {
    expect(parseMediaRangeHeader("bytes=90-", 100)).toEqual({
      start: 90,
      end: 99,
      length: 10,
    });
    expect(parseMediaRangeHeader("bytes=90-999", 100)).toEqual({
      start: 90,
      end: 99,
      length: 10,
    });
  });

  it("rejects malformed, multiple and unsatisfiable ranges", () => {
    expect(parseMediaRangeHeader(null, 100)).toBeNull();
    expect(parseMediaRangeHeader("bytes=0-1,4-5", 100)).toBeNull();
    expect(parseMediaRangeHeader("bytes=100-101", 100)).toBeNull();
    expect(parseMediaRangeHeader("bytes=-0", 100)).toBeNull();
  });
});

describe("serveBundledMusicBoxAudio", () => {
  const url = "https://cutiutamagica.eu/audio/la-vie-en-rose-atelier.m4a";
  const assets = {
    async fetch(input: RequestInfo | URL, init?: RequestInit) {
      const request = new Request(input, init);
      expect(request.headers.has("range")).toBe(false);
      return new Response(request.method === "HEAD" ? null : Uint8Array.of(10, 20, 30, 40), {
        headers: { "content-length": "4", etag: '"track"' },
      });
    },
  };

  it("serves only the bytes requested by the player", async () => {
    const response = await serveBundledMusicBoxAudio(
      new Request(url, { headers: { range: "bytes=0-1" } }),
      assets,
    );
    expect(response.status).toBe(206);
    expect(response.headers.get("content-type")).toBe("audio/mp4");
    expect(response.headers.get("content-range")).toBe("bytes 0-1/4");
    expect(response.headers.get("content-length")).toBe("2");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(Uint8Array.of(10, 20));
  });

  it("reports the representation size for invalid ranges and HEAD requests", async () => {
    const invalid = await serveBundledMusicBoxAudio(
      new Request(url, { headers: { range: "bytes=4-" } }),
      assets,
    );
    expect(invalid.status).toBe(416);
    expect(invalid.headers.get("content-range")).toBe("bytes */4");
    const head = await serveBundledMusicBoxAudio(new Request(url, { method: "HEAD" }), assets);
    expect(head.status).toBe(200);
    expect(head.headers.get("accept-ranges")).toBe("bytes");
    expect(head.headers.get("content-length")).toBe("4");
    expect(head.body).toBeNull();
  });
});
