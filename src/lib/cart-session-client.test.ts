import { beforeEach, afterEach, it, expect, vi } from "vitest";
const blank = () => ({ checkout: null, cart: [], revision: 0, accountId: null, expiresAt: null });
beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());
it("debounces merged customer progress into one record update, without card or URL fields", async () => {
  let state = blank();
  const fetcher = vi.fn(async (_url: string, options?: RequestInit) => {
    if (options?.method === "PUT") {
      const body = JSON.parse(String(options.body));
      state = {
        ...state,
        checkout: body.checkout,
        cart: body.cart ?? [],
        revision: state.revision + 1,
      };
    }
    return Response.json({ data: state });
  });
  vi.stubGlobal("fetch", fetcher);
  const client = await import("./cart-session-client");
  client.scheduleCartSession({ checkout: { customer: { email: "a@example.test" } } });
  client.scheduleCartSession({ checkout: { customer: { address: "Private local address" } } });
  client.scheduleCartSession({
    checkout: { shippingOption: "home_delivery", shippingCourier: "Cargus" },
  });
  client.scheduleCartSession({ cart: [{ productId: "kitten", quantity: 2, fragranceUnits: [1] }] });
  await client.flushCartSession();
  const puts = fetcher.mock.calls.filter(([, o]) => o?.method === "PUT");
  expect(puts).toHaveLength(1);
  expect(JSON.parse(String(puts[0][1]?.body))).toMatchObject({
    checkout: {
      customer: { email: "a@example.test", address: "Private local address" },
      shippingOption: "home_delivery",
      shippingCourier: "Cargus",
    },
    cart: [{ quantity: 2, fragranceUnits: [1] }],
  });
  client.clearPrivateCommerceMemory();
  expect(client.cartSessionSnapshot().checkout).toBeNull();
});
it("serializes a save already in flight and never creates two simultaneous guest carts", async () => {
  let release: () => void = () => {},
    count = 0,
    active = 0,
    maxActive = 0;
  const gate = new Promise<void>((r) => {
    release = r;
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, options?: RequestInit) => {
      if (options?.method !== "PUT") return Response.json({ data: blank() });
      active++;
      maxActive = Math.max(maxActive, active);
      count++;
      if (count === 1) await gate;
      active--;
      return Response.json({ data: { ...blank(), revision: count } });
    }),
  );
  const client = await import("./cart-session-client");
  await client.loadCartSession();
  client.scheduleCartSession({ checkout: { customer: { name: "First" } } });
  const first = client.flushCartSession();
  client.scheduleCartSession({ checkout: { customer: { name: "Latest" } } });
  const second = client.flushCartSession(true);
  release();
  await Promise.all([first, second]);
  expect(maxActive).toBe(1);
  expect(count).toBe(2);
  client.clearPrivateCommerceMemory();
});
it("does not resurrect private fields from an outstanding response after logout or order conversion", async () => {
  let release: (response: Response) => void = () => {};
  vi.stubGlobal(
    "fetch",
    vi.fn(
      () =>
        new Promise<Response>((r) => {
          release = r;
        }),
    ),
  );
  const client = await import("./cart-session-client");
  const request = client.loadCartSession();
  client.completeCartProgress();
  release(
    Response.json({ data: { ...blank(), checkout: { customer: { email: "old@example.test" } } } }),
  );
  await request;
  expect(client.cartSessionSnapshot().checkout).toBeNull();
  client.scheduleCartSession({ checkout: { customer: { email: "late@example.test" } } });
  await client.flushCartSession();
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("reports failed saves without blocking checkout and preserves the pending fields for retry", async () => {
  let fail = true;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, options?: RequestInit) =>
      options?.method === "PUT" && fail
        ? new Response("", { status: 503 })
        : Response.json({ data: { ...blank(), revision: 1 } }),
    ),
  );
  const client = await import("./cart-session-client");
  client.scheduleCartSession({ checkout: { customer: { email: "retry@example.test" } } });
  await expect(client.flushCartSession()).rejects.toThrow();
  expect(client.cartSessionSnapshot().saveUnavailable).toBe(true);
  fail = false;
  await client.flushCartSession();
  expect(client.cartSessionSnapshot().saveUnavailable).not.toBe(true);
  client.clearPrivateCommerceMemory();
});

it("keeps a gift edit available in this tab while its save is pending or unavailable", async () => {
  const { emptyGift } = await import("./gift-mode");
  const gift = { ...emptyGift(), enabled: true };
  let completeSave: (response: Response) => void = () => {};
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, options?: RequestInit) => {
      if (options?.method !== "PUT") return Response.json({ data: blank() });
      return new Promise<Response>((resolve) => {
        completeSave = resolve;
      });
    }),
  );

  const client = await import("./cart-session-client");
  await client.loadCartSession();
  client.scheduleCartSession({ checkout: { gift } });
  const firstSave = client.flushCartSession();
  expect(client.pendingCartGift()).toEqual(gift);
  completeSave(new Response(null, { status: 503 }));
  await expect(firstSave).rejects.toThrow("Save unavailable");
  expect(client.pendingCartGift()).toEqual(gift);

  const retry = client.flushCartSession();
  completeSave(Response.json({ data: { ...blank(), checkout: { gift }, revision: 1 } }));
  await retry;
  expect(client.pendingCartGift()).toBeUndefined();
  expect(client.cartSessionSnapshot().checkout?.gift).toEqual(gift);

  client.scheduleCartSession({ checkout: { gift } });
  client.clearPrivateCommerceMemory();
  expect(client.pendingCartGift()).toBeUndefined();
});
it("removes the optional visit when consent is withdrawn during the initial save", async () => {
  const visit = { views: 2, productViews: 1, adds: 1, plays: 0, seconds: 42 };
  const summary = vi.fn<() => typeof visit | null>(() => visit);
  vi.doMock("./cart-visit", () => ({ cartVisitSummary: summary, forgetCartVisit: vi.fn() }));
  try {
    const cart = [{ productId: "kitten", quantity: 1 }];
    const fetcher = vi.fn(async (path: string, init?: RequestInit) => {
      if (init?.method !== "PUT") return Response.json({ data: blank() });
      if (path.includes("?visit")) return Response.json({ data: { received: true } });
      summary.mockReturnValue(null);
      return Response.json({ data: { ...blank(), cart, revision: 1 } });
    });
    vi.stubGlobal("fetch", fetcher);
    const client = await import("./cart-session-client");
    await client.loadCartSession();
    client.scheduleCartSession({ cart });
    await client.flushCartSession();
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(JSON.parse(String(fetcher.mock.calls[1][1]?.body)).visit).toEqual(visit);
    expect(fetcher.mock.calls[2][0]).toBe("/api/v1/cart/session?visit=1");
    expect(JSON.parse(String(fetcher.mock.calls[2][1]?.body))).toEqual({
      visit: null,
      revision: 1,
    });
  } finally {
    vi.doUnmock("./cart-visit");
  }
});
