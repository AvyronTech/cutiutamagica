// The SmartShip /cost API does not expose a printing-required flag. These IDs
// are marked as requiring a printed label in the connected SmartShip account.
export const PRINT_REQUIRED_COURIER_IDS = new Set([5, 19]);

export function checkoutHomeCourier(id: number, name: string): string | null {
  if (PRINT_REQUIRED_COURIER_IDS.has(id) || id === 12) return null;
  const label = name.trim().toLowerCase();
  if (/^fan(?:[\s-]*courier)?\b/.test(label)) return "FAN Courier";
  if (/^(?:urgent[\s-]+)?cargus\b/.test(label)) return "Cargus";
  if (/^dpd\b/.test(label)) return "DPD";
  if (/^same[\s-]*day\b/.test(label) && !/easy[\s-]*box/.test(label)) return "SAMEDAY";
  return null;
}
