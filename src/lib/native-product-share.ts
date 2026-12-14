export type NativeShareResult = "shared" | "cancelled" | "unavailable" | "failed";
type ShareNavigator = {
  share?: (data: ShareData) => Promise<void>;
  canShare?: (data: ShareData) => boolean;
};
export function canShareProduct(data: ShareData, host: ShareNavigator = navigator) {
  try {
    return typeof host.share === "function" && (!host.canShare || host.canShare(data));
  } catch {
    return false;
  }
}
/** Invoke directly within the click: no image fetch or reward request may consume user activation first. */
export async function nativeProductShare(
  data: ShareData,
  host: ShareNavigator = navigator,
): Promise<NativeShareResult> {
  if (!canShareProduct(data, host)) return "unavailable";
  try {
    await host.share!(data);
    return "shared";
  } catch (error) {
    return (error as { name?: string })?.name === "AbortError" ? "cancelled" : "failed";
  }
}
