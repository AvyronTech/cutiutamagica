import { expect, it, vi } from "vitest";
import { canShareProduct, nativeProductShare } from "./native-product-share";
const data = {
  title: "Cutiuța Magică",
  url: "https://cutiutamagica.eu/produs-cutiuta-muzicala-pisicuta-si-luna",
};
it("opens the native sheet synchronously during the gesture and distinguishes successful handoff", async () => {
  const share = vi.fn(async () => {});
  const operation = nativeProductShare(data, { share, canShare: () => true });
  expect(share).toHaveBeenCalledWith(data);
  expect(await operation).toBe("shared");
});
it("does not present unsupported sharing as available", async () => {
  expect(canShareProduct(data, {})).toBe(false);
  expect(await nativeProductShare(data, {})).toBe("unavailable");
  const share = vi.fn();
  expect(await nativeProductShare(data, { share, canShare: () => false })).toBe("unavailable");
  expect(share).not.toHaveBeenCalled();
});
it("cancellation never becomes successful sharing or an error", async () => {
  expect(
    await nativeProductShare(data, {
      share: async () => {
        throw new DOMException("Dismissed", "AbortError");
      },
    }),
  ).toBe("cancelled");
});
it("handles denied policy or unsupported payload without pretending to share", async () => {
  expect(
    await nativeProductShare(data, {
      share: async () => {
        throw new DOMException("Denied", "NotAllowedError");
      },
    }),
  ).toBe("failed");
  expect(
    canShareProduct(data, {
      share: async () => {},
      canShare: () => {
        throw Error("Unsupported");
      },
    }),
  ).toBe(false);
});
