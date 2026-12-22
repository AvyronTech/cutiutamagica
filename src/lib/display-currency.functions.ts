import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import {
  currencyForCountry,
  parseEcbRate,
  validDisplayRate,
  type DisplayExchangeRate,
} from "./display-currency";

let cached: { value: DisplayExchangeRate; expires: number } | null = null;
let retryAfter = 0;
let pending: Promise<DisplayExchangeRate | null> | null = null;

/** A per-visitor preference outside the shared storefront HTML cache. */
export const getDefaultDisplayCurrency = createServerFn({ method: "GET" }).handler(() => {
  setResponseHeader("cache-control", "private, no-store");
  const request = getRequest();
  return currencyForCountry(request.cf?.country ?? request.headers.get("cf-ipcountry"));
});

/** Public indicative reference only; never used for charging, invoices or order totals. */
export const getDisplayExchangeRate = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("cache-control", "private, no-store");
  if (cached && cached.expires > Date.now() && validDisplayRate(cached.value)) return cached.value;
  if (retryAfter > Date.now())
    return cached && validDisplayRate(cached.value) ? cached.value : null;
  if (!pending)
    pending = (async () => {
      try {
        const response = await fetch(
          "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml",
          {
            signal: AbortSignal.timeout(5000),
            cf: { cacheEverything: true, cacheTtl: 3600 },
          },
        );
        if (!response.ok || Number(response.headers.get("content-length")) > 65_536)
          throw new Error("Official rate unavailable");
        const value = parseEcbRate(await response.text());
        retryAfter = 0;
        cached = { value, expires: Date.now() + 3_600_000 };
        return value;
      } catch {
        retryAfter = Date.now() + 60_000;
        return cached && validDisplayRate(cached.value) ? cached.value : null;
      }
    })().finally(() => {
      pending = null;
    });
  return pending;
});
