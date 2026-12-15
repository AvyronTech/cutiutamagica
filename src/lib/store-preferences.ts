export type StorePreferences = {
  text: 0 | 1 | 2;
  contrast: boolean;
  links: boolean;
};
export const defaultStorePreferences: StorePreferences = {
  text: 0,
  contrast: false,
  links: false,
};
export function readStorePreferences(value: unknown): StorePreferences {
  const p = value && typeof value === "object" ? (value as Partial<StorePreferences>) : {};
  return {
    text: p.text === 1 || p.text === 2 ? p.text : 0,
    contrast: p.contrast === true,
    links: p.links === true,
  };
}
