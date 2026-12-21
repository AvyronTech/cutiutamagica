import { expect, it } from "vitest";
import { productImageVariants, productPhotoPreload } from "./product-image-source";

it("preloads only the AVIF candidate that the primary picture will select", () => {
  const sizes = "(max-width: 768px) 92vw, 620px";
  const kitten = "/produse/kitten/card.webp";
  expect(productPhotoPreload(kitten, sizes)).toEqual({
    rel: "preload",
    as: "image",
    type: "image/avif",
    href: productImageVariants(kitten)?.avif,
    fetchPriority: "high",
  });
  const responsive = "/produse/falling-in-love/card.webp";
  const preload = productPhotoPreload(responsive, sizes);
  expect(preload).toMatchObject({
    imageSrcSet: productImageVariants(responsive)?.avif,
    imageSizes: sizes,
    type: "image/avif",
  });
  expect(preload).not.toHaveProperty("href");
  expect(productPhotoPreload("/media/remote-product", sizes)).toBeNull();
});
