import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({
  createStart: (configure: () => unknown) => configure(),
  createCsrfMiddleware: (options: unknown) => ({ csrf: options }),
  createMiddleware: () => ({ server: (handler: unknown) => ({ handler }) }),
}));

import { startInstance } from "./start";

describe("Cloudflare-only commerce sessions", () => {
  it("does not attach a Lovable Cloud session to server calls", () => {
    const configuration = startInstance as unknown as {
      functionMiddleware: unknown[];
      requestMiddleware: unknown[];
    };
    expect(configuration.functionMiddleware).toEqual([]);
    expect(configuration.requestMiddleware).toHaveLength(2);
    expect(configuration.requestMiddleware[0]).toHaveProperty("csrf");
    expect(configuration.requestMiddleware[1]).toHaveProperty("handler");
  });
});
