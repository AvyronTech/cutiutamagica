export type SeoCheckMessage = { version: 8; type: "seo.check"; path: string; token: string };
export function isSeoCheckMessage(value: unknown): value is SeoCheckMessage {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    row.version === 8 &&
    row.type === "seo.check" &&
    typeof row.path === "string" &&
    row.path.length <= 512 &&
    typeof row.token === "string" &&
    /^[a-f0-9-]{36}$/.test(row.token)
  );
}

export type SeoScheduleMessage = { version: 8; type: "seo.schedule" };
export function isSeoScheduleMessage(value: unknown): value is SeoScheduleMessage {
  return (
    !!value &&
    typeof value === "object" &&
    Object.keys(value).length === 2 &&
    (value as Record<string, unknown>).version === 8 &&
    (value as Record<string, unknown>).type === "seo.schedule"
  );
}
