import { useSyncExternalStore } from "react";
import { z } from "zod";

// Device-only display choices. Never persist identities, sessions or order data.
const options = z.object({
  days: z.union([z.literal(7), z.literal(30), z.literal(90)]).catch(30),
  recent: z.union([z.literal(3), z.literal(4), z.literal(6)]).catch(6),
  menu: z.enum(["standard", "active", "expanded"]).catch("standard"),
  notifications: z.union([z.literal(30), z.literal(60), z.literal(120)]).catch(30),
});
const key = "cutiuta:admin-display";
const soundKey = "cutiuta:notification-sound";
const update = "cutiuta:admin-preferences-change";
export function parsePreferences(raw: string | null, sound: string | null) {
  let data;
  try {
    data = JSON.parse(raw ?? "{}");
  } catch {
    data = {};
  }
  const result = options.safeParse(data);
  return { ...(result.success ? result.data : options.parse({})), sound: sound === "on" };
}
export type AdminPreferences = ReturnType<typeof parsePreferences>;
const defaults = parsePreferences(null, null);
function snapshot() {
  try {
    return JSON.stringify(
      parsePreferences(localStorage.getItem(key), localStorage.getItem(soundKey)),
    );
  } catch {
    return JSON.stringify(defaults);
  }
}
export function defaultReportDays(): AdminPreferences["days"] {
  return JSON.parse(snapshot()).days;
}
function listen(fn: () => void) {
  window.addEventListener(update, fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener(update, fn);
    window.removeEventListener("storage", fn);
  };
}
export function useAdminPreferences(): AdminPreferences {
  return JSON.parse(useSyncExternalStore(listen, snapshot, () => JSON.stringify(defaults)));
}
export function saveDisplayPreference(change: Partial<AdminPreferences>) {
  try {
    const next = { ...JSON.parse(snapshot()), ...change };
    if (change.sound !== undefined) localStorage.setItem(soundKey, next.sound ? "on" : "off");
    else localStorage.setItem(key, JSON.stringify(options.parse(next)));
    window.dispatchEvent(new Event(update));
    return true;
  } catch {
    return false;
  }
}
