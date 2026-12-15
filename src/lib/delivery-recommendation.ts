export function recommendedDelivery<
  T extends {
    price: number;
    rate?: number;
    expiresAt: string;
    estimate?: string | null;
    fixedFallback?: boolean;
  },
>(offers: T[], now = Date.now()): T | null {
  return (
    offers
      .filter((o) => Number.isFinite(o.price) && o.price >= 0 && Date.parse(o.expiresAt) > now)
      .sort(
        (a, b) =>
          a.price - b.price ||
          Number(!!a.fixedFallback) - Number(!!b.fixedFallback) ||
          (a.rate ?? a.price) - (b.rate ?? b.price) ||
          (Date.parse(a.estimate ?? "") || Infinity) - (Date.parse(b.estimate ?? "") || Infinity),
      )[0] ?? null
  );
}
