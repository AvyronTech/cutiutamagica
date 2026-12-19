import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  env: { APP_ENV: "local", DB: {}, CACHE: {}, MEDIA: {} },
  ctx: { waitUntil: vi.fn() },
}));
vi.mock("../server", () => ({ default: { fetch: mocks.fetch } }));
vi.mock("./runtime", () => ({ env: mocks.env, ctx: mocks.ctx }));
import preview from "./server";

describe("isolated editor entry", () => {
  beforeEach(() => mocks.fetch.mockReset());
  it.each(["/index", "/index/"])(
    "redirects the editor homepage %s without calling the store",
    async (path) => {
      const response = await preview.fetch(new Request(`http://localhost:8080${path}?preview=1`));
      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("http://localhost:8080/?preview=1");
      expect(mocks.fetch).not.toHaveBeenCalled();
    },
  );
  it("passes the same local bindings and request to the existing store", async () => {
    const request = new Request("http://localhost:8080/produse");
    const response = new Response("catalog");
    mocks.fetch.mockResolvedValue(response);
    expect(await preview.fetch(request)).toBe(response);
    expect(mocks.fetch).toHaveBeenCalledWith(request, mocks.env, mocks.ctx);
  });
  it("does not bypass the store's administrative access check", async () => {
    const request = new Request("http://localhost:8080/admin");
    const response = Response.redirect("http://localhost:8080/auth");
    mocks.fetch.mockResolvedValue(response);
    expect(await preview.fetch(request)).toBe(response);
    expect(mocks.fetch).toHaveBeenCalledWith(request, mocks.env, mocks.ctx);
  });
});
