import { describe, expect, it, vi, afterEach } from "vitest";
import {
  authenticateSameday,
  getSamedayStatusPage,
  parseSamedayStatusPage,
  parseSamedaySyncTracking,
  samedayParcelIndex,
  type SamedayStatusEvent,
} from "./sameday";

const event = (
  statusLabel: string,
  changes: Partial<SamedayStatusEvent> = {},
): SamedayStatusEvent => ({
  parcelAwbNumber: "AWB123001",
  statusId: 1,
  statusLabel,
  statusState: "",
  statusDate: "2026-12-19T13:19:33.000Z",
  transitLocation: "",
  inReturn: false,
  ...changes,
});
afterEach(() => vi.unstubAllGlobals());
describe("SAMEDAY status-sync contract", () => {
  it("validates paginated account events and discards unnecessary provider fields", () => {
    const result = parseSamedayStatusPage(
      {
        currentPage: 1,
        perPage: 100,
        data: [
          {
            ...event("Coletul a fost livrat cu succes.", { statusId: 9 }),
            lockerDetails: { email: "private@example.test" },
          },
        ],
      },
      1,
    );
    expect(result[0]).not.toHaveProperty("lockerDetails");
    expect(() => parseSamedayStatusPage({ currentPage: 2, perPage: 100, data: [] }, 1)).toThrow();
    expect(() =>
      parseSamedayStatusPage(
        { currentPage: 1, perPage: 100, data: [{ ...event("Livrat"), statusDate: "invalid" }] },
        1,
      ),
    ).toThrow();
  });
  it("never equates shipping fee payment or declared COD with receipt", () => {
    expect(
      parseSamedaySyncTracking(
        [event("Am înregistrat plata pentru serviciul de livrare.")],
        "AWB123",
      ),
    ).toMatchObject({ status: "label_created", expectedCodBani: null, deliveredAt: null });
    expect(() =>
      parseSamedaySyncTracking(
        [event("Rambursul a fost plătit, dar livrarea nu a fost finalizată.")],
        "AWB123",
      ),
    ).toThrow(/nerecunoscut/);
  });
  it("uses real delivery event 9 and its timestamp, with exact parcel ownership", () => {
    const delivered = event("Coletul a fost livrat cu succes.", { statusId: 9 });
    expect(parseSamedaySyncTracking([delivered], "AWB123")).toMatchObject({
      status: "delivered",
      deliveredAt: "2026-12-19T13:19:33.000Z",
    });
    expect(() => parseSamedaySyncTracking([delivered], "WRONG123")).toThrow();
    expect(() => parseSamedaySyncTracking([{ ...delivered, statusId: 1 }], "AWB123")).toThrow();
    expect(samedayParcelIndex("AWB123", "AWB1234001")).toBeNull();
    expect(samedayParcelIndex("AWB123", "AWB123000")).toBeNull();
  });
  it("requires all parcels and does not confuse return delivery with customer delivery", () => {
    const first = event("Coletul a fost livrat cu succes.", { statusId: 9 });
    expect(parseSamedaySyncTracking([first], "AWB123", 2)).toMatchObject({
      status: "in_transit",
      deliveredAt: null,
    });
    expect(
      parseSamedaySyncTracking(
        [first, { ...first, parcelAwbNumber: "AWB123002", statusDate: "2026-12-19T14:00:00.000Z" }],
        "AWB123",
        2,
      ),
    ).toMatchObject({ status: "delivered", deliveredAt: "2026-12-19T14:00:00.000Z" });
    expect(parseSamedaySyncTracking([{ ...first, inReturn: true }], "AWB123")).toMatchObject({
      status: "returned",
      deliveredAt: null,
    });
  });
  it("distinguishes Easyway first-mile deposit 145 from courier custody", () => {
    const deposit = event("Coletul a fost ridicat de către curier din punctul de predare.", {
      statusId: 145,
      statusDate: "2026-12-18T12:57:41.000Z",
    });
    expect(parseSamedaySyncTracking([deposit], "AWB123")).toMatchObject({
      status: "label_created",
      pickupAt: null,
    });
    const collected = event("Coletul se află în depozitul central și urmează să fie procesat.", {
      statusId: 84,
      statusDate: "2026-12-18T15:12:30.000Z",
    });
    expect(parseSamedaySyncTracking([deposit, collected], "AWB123")).toMatchObject({
      status: "in_transit",
      pickupAt: "2026-12-18T15:12:30.000Z",
    });
  });
  it("keeps refusal and uncollected locker parcels distinct", () => {
    expect(
      parseSamedaySyncTracking([event("Coletul a fost refuzat la livrare.")], "AWB123"),
    ).toMatchObject({ status: "exception", failureReason: "refused" });
    expect(
      parseSamedaySyncTracking(
        [event("Termenul de păstrare a coletului în punctul de ridicare a expirat.")],
        "AWB123",
      ),
    ).toMatchObject({ status: "exception", failureReason: "uncollected" });
  });
  it("requests only official bounded status-sync windows, with no arbitrary next links", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL) =>
        new Response(JSON.stringify({ currentPage: 1, perPage: 100, data: [] })),
    );
    vi.stubGlobal("fetch", fetchMock);
    await getSamedayStatusPage("test-token", 10000, 17200, 1);
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.pathname).toBe("/api/client/status-sync");
    expect(url.searchParams.get("startTimestamp")).toBe("10000");
    await expect(getSamedayStatusPage("test-token", 1, 7202, 1)).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

// Cloudflare's configured compatibility date rejects redirect:"error" unless an
// additional compatibility flag is enabled. Manual never forwards credentials.
describe("SAMEDAY Worker redirect compatibility", () => {
  it("fails closed on provider redirects without forwarding the credentials", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) =>
        new Response(null, {
          status: 302,
          headers: { location: "https://untrusted.example.test/" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      authenticateSameday({
        SAMEDAY_API_CREDENTIALS: JSON.stringify({ username: "test", password: "test" }),
      } as import("./provider-runtime").CommerceEnv),
    ).rejects.toThrow(/Autentificarea/);
    await expect(getSamedayStatusPage("test-token", 10000, 17200, 1)).rejects.toThrow(
      /Evenimentele/,
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const [, init] of fetchMock.mock.calls) expect(init?.redirect).toBe("manual");
  });
});
