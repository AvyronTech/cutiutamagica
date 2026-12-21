import { getProductVideoSchema } from "@/lib/product-video.functions";
import { productExtraProperties } from "@/lib/product-extra-schema";
import { ProductExtraMagic } from "@/components/site/ProductExtraMagic";
import { extraMagicTotal, type ExtraMagicId } from "@/lib/magic-cart";
import { ProductEncyclopedia } from "@/components/site/ProductEncyclopedia";
import { storeSchema } from "@/i18n/store-schema";
import { storeText, storeFormat, storeHref } from "@/i18n/storefront";
import { useReducedMotion } from "framer-motion";
import { ArrowRight, Pause, Play } from "lucide-react";
import { ProductReviews } from "@/components/site/ProductReviews";
import { getPublicReviews } from "@/lib/reviews.functions";
import { musicBoxProductSchema } from "@/lib/commerce-structured-data";
import { publicProductOffer, productMechanismLabel } from "@/lib/commerce-seo";
import { ProductDiscovery, ProductMakingNote } from "@/components/site/ProductDiscovery";

import { ProductWorld } from "@/components/site/ProductWorld";
import { animateIntoCart } from "@/lib/cart-flight";
import { ProductInterest } from "@/components/site/ProductInterest";
import { createFileRoute, Link, notFound, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ProductLightbox } from "@/components/site/ProductLightbox";
import { FeatureBoundary } from "@/components/FeatureBoundary";
import { ShoppingBag, Music, Gift, Sparkles, Minus, Plus, Rotate3D, Hourglass } from "lucide-react";
import { isAvailable, MAX_QTY } from "@/data/products";
import { loadStorefrontPricing } from "@/lib/storefront-pricing";
import { catalogProducts } from "@/lib/catalog-products";
import { useShop } from "@/store/shop";
import { ProductImage } from "@/components/site/ProductImage";
import { productPhotoPreload } from "@/lib/product-image-source";
import { ProductPrice } from "@/components/site/ProductPrice";
import { ProductStockStatus } from "@/components/site/ProductStockStatus";
import { playTick } from "@/lib/sound";
import { notifyAddedToCart } from "@/lib/notify";
import { ProductCardCarousel } from "@/components/site/ProductCardCarousel";
import { ProductShare } from "@/components/site/ProductShare";
import { LimitedEditionBadge } from "@/components/site/LimitedEditionBadge";
import {
  ProductAnimation,
  ProductAudioOverlay,
  ProductAudioUnavailable,
  ProductSpinViewer,
  useProductExperience,
} from "@/components/site/ProductMediaExperience";
import { ProductDeliveryEstimate } from "@/components/site/ProductDeliveryEstimate";
import { ProductMobileBuyBar } from "@/components/site/ProductMobileBuyBar";
import { trackGrowthEvent } from "@/lib/growth-events";
import { productShareImage, seoHead } from "@/lib/seo-head";
import { sameMelodyModels } from "@/lib/melody-collection";
import { productIdFromPublicSlug, productPath, productLink } from "@/lib/product-url";
import { getPublicShippingPolicy } from "@/lib/shipping-policy.functions";

const primaryPhotoSizes = "(max-width: 768px) 92vw, 620px";

export const Route = createFileRoute("/produs-cutiuta-muzicala-{$slug}")({
  component: ProductPage,
  loader: async ({ params, context, location }) => {
    const pricing = await loadStorefrontPricing(context.queryClient);
    const productId = productIdFromPublicSlug(params.slug.toLowerCase());
    const product = catalogProducts(pricing.catalog).find((p) => p.id === productId);
    if (!product) throw notFound();
    if (productPath(product.id) !== `/produs-cutiuta-muzicala-${params.slug}`)
      throw redirect({
        href: storeHref(productPath(product.id)) + location.searchStr,
        statusCode: 301,
      });
    const [reviews, shippingPolicy, videoSchema] = await Promise.all([
      getPublicReviews({ data: { slug: product.id } }),
      getPublicShippingPolicy(),
      getProductVideoSchema({ data: { slug: product.id } }),
    ]);
    return {
      product,
      reviews,
      shippingPolicy,
      videoSchema,
      extraProperties: productExtraProperties(
        product.id,
        isAvailable(product),
        pricing.fragrance.available,
        pricing.extras,
      ),
    };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const path = productPath(loaderData.product.id);
    const url = `https://cutiutamagica.eu${path}`;
    const image = loaderData.product.image.startsWith("http")
      ? loaderData.product.image
      : `https://cutiutamagica.eu${loaderData.product.image}`;
    const offer = publicProductOffer(loaderData.product);
    const absolute = (src: string) =>
      src.startsWith("http") ? src : `https://cutiutamagica.eu${src}`;
    const images = [
      ...new Set([image, ...loaderData.product.gallery.map((entry) => absolute(entry.src))]),
    ];
    const inStock = isAvailable(loaderData.product);
    const description =
      loaderData.product.seoDescription ||
      [
        loaderData.product.tagline,
        productMechanismLabel(loaderData.product.mechanismType),
        loaderData.product.melody,
      ]
        .filter(Boolean)
        .map((part) => storeText(part))
        .join(" · ");
    const seo = seoHead({
      title: loaderData.product.seoTitle || `${loaderData.product.name} | Cutiuța Magică`,
      description,
      path,
      image: productShareImage(image),
      imageAlt: storeFormat`${loaderData.product.name} — fotografie de produs`,
      type: "product",
    });
    const primaryPhoto = loaderData.product.gallery[0]?.src ?? loaderData.product.image;
    const preload = productPhotoPreload(primaryPhoto, primaryPhotoSizes);
    return {
      ...seo,
      links: [...seo.links, ...(preload ? [preload] : [])],
      meta: [
        ...seo.meta,
        ...(offer
          ? [
              { property: "product:price:amount", content: String(offer.price) },
              { property: "product:price:currency", content: offer.currency },
            ]
          : []),
        { property: "product:availability", content: inStock ? "in stock" : "out of stock" },
      ],
      scripts: [
        ...(loaderData.videoSchema
          ? [
              {
                type: "application/ld+json",
                children: storeSchema({
                  "@context": "https://schema.org",
                  ...loaderData.videoSchema,
                  description: storeText(description),
                }),
              },
            ]
          : []),
        {
          type: "application/ld+json",
          children: storeSchema(
            musicBoxProductSchema({
              product: loaderData.product,
              url,
              images,
              description: [loaderData.product.description, loaderData.product.discovery?.intro]
                .filter(Boolean)
                .map((part) => storeText(part))
                .join(" "),
              reviews: loaderData.reviews,
              extras: loaderData.extraProperties,
              shipping: loaderData.shippingPolicy,
            }),
          ),
        },
        {
          type: "application/ld+json",
          children: storeSchema({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: "Acasă",
                item: "https://cutiutamagica.eu/",
              },
              {
                "@type": "ListItem",
                position: 2,
                name: "Produse",
                item: "https://cutiutamagica.eu/produse",
              },
              { "@type": "ListItem", position: 3, name: loaderData.product.name, item: url },
            ],
          }),
        },
      ],
    };
  },
});

function ProductOperation({ mechanismType }: { mechanismType?: string }) {
  if (mechanismType !== "manual_crank") return null;
  return (
    <section>
      <h3>{storeText("Funcționare")}</h3>
      <p>
        {storeText(
          "Rotești ușor manivela și melodia se aude cât timp o învârți, inclusiv cu capacul închis. Nu are nevoie de baterii; deschizi capacul când vrei să privești mecanismul.",
        )}
      </p>
    </section>
  );
}

function ProductPage() {
  const { product: loadedProduct, reviews, shippingPolicy } = Route.useLoaderData();
  const {
    addToCart,
    products,
    itemsDetailed,
    promotion,
    extraMagicOptions,
    fragranceAvailable,
    hydrated,
  } = useShop();
  const product = products.find((p) => p.id === loadedProduct.id) ?? {
    ...loadedProduct,
    availability: "out_of_stock" as const,
  };
  const [qty, setQty] = useState(1);
  const [extraError, setExtraError] = useState("");
  const [extraFragrance, setExtraFragrance] = useState(false);
  const [extras, setExtras] = useState<ExtraMagicId[]>([]);
  const extraBani =
    (extraFragrance ? qty * 1500 : 0) +
    extraMagicTotal(
      [{ extras: extras.map((id) => ({ id, units: Array.from({ length: qty }, (_, i) => i) })) }],
      extraMagicOptions,
    );

  const [active, setActive] = useState(0);
  const [show360, setShow360] = useState(false);
  const gallerySwipe = useRef<{ x: number; y: number; at: number } | null>(null);
  const suppressGalleryClick = useRef(false);
  const experienceQuery = useProductExperience(product.id);

  const addProductToCart = (event: React.MouseEvent<HTMLButtonElement>, quantity = qty) => {
    const unavailable = extras.some((id) => {
      const option = extraMagicOptions.find((o) => o.id === id);
      const existing =
        itemsDetailed.find((i) => i.id === product.id)?.extras?.find((e) => e.id === id)?.units
          .length ?? 0;
      return (
        !option?.available ||
        (Boolean(option.bodies?.length) && !option.bodies?.includes(product.id)) ||
        (option.physical && (option.stock[product.id] ?? 0) < quantity + existing)
      );
    });
    if (unavailable || (extraFragrance && !fragranceAvailable)) {
      setExtraError(
        storeText(
          "Verifică opțiunile Extra Magie: una dintre ele nu este disponibilă pentru cantitatea aleasă.",
        ),
      );
      return;
    }
    setExtraError("");
    const added = addToCart(product.id, quantity, { fragrance: extraFragrance, extras });
    animateIntoCart(event.currentTarget, product.image, added);
    notifyAddedToCart(product.name, added);
  };

  const related = useMemo(
    () =>
      products
        .filter((p) => p.id !== product.id)
        // Întâi modelele disponibile acum, apoi cele din aceeași categorie.
        .sort(
          (a, b) =>
            Number(isAvailable(b)) - Number(isAvailable(a)) ||
            Number(b.category === product.category) - Number(a.category === product.category),
        )
        .slice(0, 4),
    [product.id, product.category, products],
  );
  const gallery = product.gallery.length
    ? product.gallery
    : [{ src: product.image, label: product.name }];
  const available = isAvailable(product);
  const offer = publicProductOffer(product);
  const mechanism = productMechanismLabel(product.mechanismType);
  const activeOptions = productExtraProperties(
    product.id,
    available,
    fragranceAvailable,
    extraMagicOptions,
  );
  const kitten = product.id === "kitten";
  const isInCart = itemsDetailed.some((item) => item.product.id === product.id);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [galleryReady, setGalleryReady] = useState(false);
  const currentImage = gallery[active] ?? gallery[0] ?? { src: product.image, label: product.name };
  const spin = experienceQuery.data?.spin360 ?? null;
  const has360 = Boolean(
    spin &&
    ((spin.spin_type === "image_sequence" && spin.frames.length >= 2) ||
      (["turntable_video", "glb_model"].includes(spin.spin_type) && spin.primaryMediaUrl)),
  );
  const spinThumb = spin ? (spin.coverUrl ?? spin.frames[0]?.url ?? null) : null;
  const galleryRoot = useRef<HTMLDivElement>(null);
  const galleryThumbnails = useRef<HTMLDivElement>(null);
  const firstGalleryAdvance = useRef(true);
  const [mobileGallery, setMobileGallery] = useState(false);
  const reducedMotion = useReducedMotion();
  const [galleryPaused, setGalleryPaused] = useState(false);
  const [galleryInteracting, setGalleryInteracting] = useState(false);
  const [galleryVisible, setGalleryVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  useEffect(() => setGalleryReady(true), []);
  useEffect(() => {
    const query = matchMedia("(max-width: 767px)");
    const sync = () => setMobileGallery(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    setQty(1);
    setExtras([]);
    setExtraFragrance(false);
    setExtraError("");
    setActive(0);
    setShow360(false);
    setGalleryPaused(false);
    setZoomOpen(false);
    suppressGalleryClick.current = false;
    firstGalleryAdvance.current = true;
  }, [product.id]);
  useEffect(() => {
    if (!mobileGallery) return;
    const row = galleryThumbnails.current;
    const selected = row?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!row || !selected) return;
    row.scrollTo({
      left: selected.offsetLeft - (row.clientWidth - selected.clientWidth) / 2,
      behavior: reducedMotion ? "instant" : "smooth",
    });
  }, [active, show360, mobileGallery, reducedMotion]);
  useEffect(() => {
    const node = galleryRoot.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => setGalleryVisible(entry.isIntersecting),
      { threshold: 0.15 },
    );
    observer.observe(node);
    const sync = () => setPageVisible(!document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  useEffect(() => {
    if (
      gallery.length < 2 ||
      !galleryReady ||
      reducedMotion ||
      galleryPaused ||
      galleryInteracting ||
      !galleryVisible ||
      !pageVisible ||
      show360 ||
      zoomOpen
    )
      return;
    const timer = window.setTimeout(
      () => {
        firstGalleryAdvance.current = false;
        setActive((index) => (index + 1) % gallery.length);
      },
      mobileGallery
        ? firstGalleryAdvance.current
          ? 10_000
          : 5_000
        : active === 0
          ? 12_000
          : 5_000,
    );
    return () => window.clearTimeout(timer);
  }, [
    active,
    product.id,
    gallery.length,
    galleryReady,
    mobileGallery,
    reducedMotion,
    galleryPaused,
    galleryInteracting,
    galleryVisible,
    pageVisible,
    show360,
    zoomOpen,
  ]);
  const moveGallery = (delta: number) => {
    if (gallery.length < 2) return;
    firstGalleryAdvance.current = false;
    setActive((current) => (current + delta + gallery.length) % gallery.length);
    setShow360(false);
    playTick();
  };

  return (
    <ProductWorld product={product}>
      <div className="product-detail-shell max-w-7xl mx-auto px-4 py-10 grid md:grid-cols-2 gap-12 items-start">
        <div
          ref={galleryRoot}
          className="product-detail-gallery perspective-1000"
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") setGalleryInteracting(true);
          }}
          onPointerLeave={() => setGalleryInteracting(false)}
          onFocusCapture={(event) =>
            setGalleryInteracting(
              !(event.target as HTMLElement).closest(".product-gallery-autoplay"),
            )
          }
          onBlurCapture={(event) => {
            if (
              !(event.relatedTarget instanceof Node) ||
              !event.currentTarget.contains(event.relatedTarget)
            )
              setGalleryInteracting(false);
          }}
        >
          {show360 && spin && has360 ? (
            <div className="relative overflow-hidden rounded-2xl shadow-warm">
              <ProductSpinViewer spin={spin} productName={product.name} />
              <LimitedEditionBadge edition={product.limitedEdition} surface="detail" />
            </div>
          ) : (
            <div className="product-main-visual relative overflow-hidden shadow-warm bg-card">
              {galleryReady && gallery.length > 1 && !reducedMotion && (
                <button
                  type="button"
                  className="product-gallery-autoplay"
                  onClick={() => setGalleryPaused((value) => !value)}
                  aria-label={storeText(
                    galleryPaused
                      ? "Pornește schimbarea fotografiilor"
                      : "Oprește schimbarea fotografiilor",
                  )}
                  aria-pressed={galleryPaused}
                >
                  {galleryPaused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
                </button>
              )}

              <button
                type="button"
                disabled={!galleryReady}
                aria-busy={!galleryReady}
                style={{ cursor: galleryReady ? "zoom-in" : "progress" }}
                onPointerDown={(event) => {
                  suppressGalleryClick.current = false;
                  if (event.pointerType === "mouse") return;
                  gallerySwipe.current = {
                    x: event.clientX,
                    y: event.clientY,
                    at: performance.now(),
                  };
                }}
                onPointerUp={(event) => {
                  const start = gallerySwipe.current;
                  gallerySwipe.current = null;
                  if (!start || event.pointerType === "mouse") return;
                  const dx = event.clientX - start.x;
                  const dy = event.clientY - start.y;
                  const quick = performance.now() - start.at < 650;
                  if (quick && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.25) {
                    suppressGalleryClick.current = true;
                    moveGallery(dx < 0 ? 1 : -1);
                  }
                }}
                onPointerCancel={() => {
                  gallerySwipe.current = null;
                }}
                onClick={(event) => {
                  const suppress = suppressGalleryClick.current;
                  suppressGalleryClick.current = false;
                  if (suppress && event.detail > 0) return;
                  setZoomOpen(true);
                  trackGrowthEvent("gallery_open", { productSlug: product.id });
                }}
                aria-label={storeText("Vezi fotografia mărită")}
                className="product-main-visual__trigger absolute inset-0 cursor-zoom-in"
              >
                <span key={currentImage.src} className="product-gallery-frame">
                  <ProductImage
                    src={currentImage.src}
                    alt={storeFormat`${product.name} — ${currentImage.label}`}
                    loading="eager"
                    fetchPriority="high"
                    sizes={primaryPhotoSizes}
                    className="h-full w-full object-cover"
                    style={{ objectPosition: currentImage.position ?? "center" }}
                  />
                </span>
              </button>
              {/* Halou cald peste fotografie: dă senzația de lumină de lumânare, fără să acopere produsul. */}
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-2xl bg-[radial-gradient(85%_65%_at_50%_15%,oklch(0.95_0.12_85/0.14),transparent_62%)]"
              />
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-[color:var(--gold)]/25"
              />
              <LimitedEditionBadge edition={product.limitedEdition} surface="detail" />
              {product.melody ? (
                <div className="product-gallery-melody absolute top-4 left-4 flex items-center gap-1.5 rounded-full border border-[#694523]/25 bg-[#fffaf0]/95 px-3 py-1.5 text-xs font-semibold text-[#322317] shadow-[0_4px_18px_#1f150f33] backdrop-blur">
                  <Music className="w-3 h-3" /> {storeText(product.melody)}
                </div>
              ) : null}
            </div>
          )}
          <p className="mt-3 text-center text-xs text-muted-foreground flex items-center justify-center gap-1">
            {show360 ? (
              <>
                <Rotate3D className="w-3 h-3" />
                {storeText(
                  spin?.spin_type === "glb_model"
                    ? " Model 3D interactiv · rotește și explorează detaliile"
                    : " Vedere 360° din cadre reale · trage sau folosește săgețile",
                )}
              </>
            ) : (
              <>
                <Sparkles className="w-3 h-3" />
                {storeText(" Atinge pentru mărire · glisează pentru altă imagine")}
              </>
            )}
          </p>
          <div
            ref={galleryThumbnails}
            role="group"
            aria-label={storeText("Fotografiile cutiuței")}
            className="product-gallery-thumbnails mt-4 grid grid-cols-4 gap-3 sm:grid-cols-5"
          >
            {gallery.map((image, index) => (
              <button
                key={`${product.id}-${image.label}`}
                type="button"
                aria-label={storeFormat`Afișează imaginea: ${image.label}`}
                aria-pressed={!show360 && active === index}
                onClick={() => {
                  firstGalleryAdvance.current = false;
                  setActive(index);
                  setShow360(false);
                  playTick();
                }}
                className={`overflow-hidden rounded-xl border p-0 bg-card transition ${!show360 && active === index ? "border-primary shadow-soft" : "border-border hover:bg-muted"}`}
              >
                <ProductImage
                  src={image.src}
                  alt={storeText(image.label)}
                  width={120}
                  height={120}
                  sizes="120px"
                  thumbnail
                  fetchPriority="low"
                  className="aspect-square w-full object-cover"
                  style={{ objectPosition: image.position ?? "center" }}
                />
              </button>
            ))}
            {has360 && (
              <button
                type="button"
                onClick={() => setShow360(true)}
                aria-pressed={show360}
                aria-label={storeText("Vedere 360 de grade")}
                className={`group relative overflow-hidden rounded-xl border p-0 bg-card transition ${show360 ? "border-[color:var(--gold)] shadow-soft" : "border-border hover:bg-muted"}`}
              >
                {spinThumb ? (
                  <img
                    src={spinThumb}
                    alt=""
                    className="aspect-square w-full object-contain opacity-80 transition group-hover:opacity-100"
                  />
                ) : (
                  <span className="block aspect-square w-full" />
                )}
                <span className="absolute inset-0 grid place-items-center">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[color:var(--gold)]/60 bg-[oklch(0.2_0.035_40/0.88)] px-2 py-1 text-[11px] font-semibold tracking-wide text-[color:var(--gold)] shadow-soft backdrop-blur">
                    <Rotate3D className="h-3.5 w-3.5" /> 360°
                  </span>
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="product-detail-copy">
          <h1 className="font-display text-4xl md:text-5xl mt-2">{storeText(product.name)}</h1>
          <p className="mt-3 text-lg text-muted-foreground">{storeText(product.tagline)}</p>
          {available ? (
            <div className="product-detail-price">
              <ProductPrice
                product={product}
                quantity={qty}
                extraBani={extraBani}
                promotion={promotion}
                size="detail"
                tone="light"
                stockStatus={<ProductStockStatus key={product.id} standardDelivery={kitten} />}
              />
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-[color:var(--gold)]/40 bg-[color:var(--gold)]/10 p-4">
              <p className="inline-flex items-center gap-2 font-display text-2xl">
                <Hourglass className="h-5 w-5 text-[color:var(--gold)]" aria-hidden />
                {storeText(
                  product.availability === "out_of_stock"
                    ? offer
                      ? "Stoc epuizat temporar"
                      : "Indisponibilă"
                    : "Disponibilă în curând",
                )}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {storeText(
                  product.availability === "out_of_stock"
                    ? "Acest model nu poate fi comandat momentan. Între timp poți alege o cutiuță disponibilă."
                    : "Pregătim acest model pentru magazin. Între timp poți alege una dintre cutiuțele disponibile acum.",
                )}
              </p>
              {offer && (
                <div className="mt-3 product-detail-price--unavailable">
                  <ProductPrice product={product} size="detail" tone="light" />
                </div>
              )}
              <div className="mt-4">
                <ProductInterest product={product} />
              </div>
              <Link
                to="/produse"
                className="product-available-link mt-3 inline-flex items-center gap-2 text-sm font-medium hover:underline"
              >
                {storeText("Vezi cutiuțele disponibile")}
              </Link>
            </div>
          )}

          <div className="product-purchase-actions mt-6">
            {available && (
              <>
                <div
                  className="product-quantity-control"
                  aria-label={storeText("Selectează numărul de cutiuțe")}
                >
                  <span className="product-quantity-control__label">{storeText("Bucăți")}</span>
                  <button
                    type="button"
                    disabled={!hydrated || qty <= 1}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label={storeText("Scade cantitatea")}
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <output aria-live="polite">{storeText(qty)}</output>
                  <button
                    type="button"
                    disabled={!hydrated || qty >= MAX_QTY}
                    onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))}
                    aria-label={storeText("Crește cantitatea")}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  disabled={!hydrated}
                  onClick={(event) => addProductToCart(event)}
                  className="product-add-button"
                >
                  <span className="product-add-button__icon">
                    <ShoppingBag aria-hidden />
                  </span>
                  <span>
                    <strong>{storeText("Adaugă în coș")}</strong>
                    <small>{storeText("Pregătește povestea")}</small>
                  </span>
                  <Sparkles className="product-add-button__spark" aria-hidden />
                </button>
              </>
            )}
          </div>

          {available && isInCart && (
            <Link to="/comanda" className="product-checkout-link mt-3">
              <span className="product-checkout-link__icon" aria-hidden>
                <Gift />
              </span>
              <span>{storeText("Comandă acum")}</span>
              <ArrowRight className="product-checkout-link__arrow" aria-hidden />
            </Link>
          )}

          <dl className="mt-4 text-sm text-muted-foreground space-y-1" data-product-facts>
            {product.melody && (
              <div>
                <dt className="inline font-medium">{storeText("Melodie")}: </dt>
                <dd className="inline">{storeText(product.melody)}</dd>
              </div>
            )}
            {mechanism && (
              <div>
                <dt className="inline font-medium">{storeText("Mecanism")}: </dt>
                <dd className="inline">{storeText(mechanism)}</dd>
              </div>
            )}
            {product.dimensions && (
              <div>
                <dt className="inline font-medium">{storeText("Dimensiuni")}: </dt>
                <dd className="inline">{storeText(product.dimensions)}</dd>
              </div>
            )}
            {activeOptions.length > 0 && (
              <div>
                <dt className="inline font-medium">{storeText("Opțiuni suplimentare")}: </dt>
                <dd className="inline">
                  {activeOptions.map((option) => storeText(option.name)).join(", ")}
                </dd>
              </div>
            )}
          </dl>

          {available && (
            <div className="product-detail-audio" aria-busy={experienceQuery.isLoading}>
              {experienceQuery.isLoading && (
                <p className="product-audio-loading">{storeText("Se pregătește audiția…")}</p>
              )}
              {experienceQuery.data?.audio && (
                <ProductAudioOverlay
                  key={experienceQuery.data.audio.media_id}
                  audio={experienceQuery.data.audio}
                  productSlug={product.id}
                />
              )}
              {!experienceQuery.isLoading && !experienceQuery.data?.audio && (
                <ProductAudioUnavailable melody={product.melody} />
              )}
            </div>
          )}

          {available && (
            <ProductExtraMagic
              productId={product.id}
              quantity={qty}
              fragrance={extraFragrance}
              selected={extras}
              onFragrance={setExtraFragrance}
              onChange={(id, selected) =>
                setExtras((current) =>
                  selected
                    ? [...current.filter((v) => v !== id), id]
                    : current.filter((v) => v !== id),
                )
              }
            />
          )}
          {extraError && (
            <p role="alert" className="text-sm text-amber-200">
              {extraError}
            </p>
          )}
          {available && (
            <ProductDeliveryEstimate
              priority={extras.includes("extra-priority")}
              policy={shippingPolicy}
            />
          )}

          {sameMelodyModels(product, products).map((model) => (
            <Link
              key={model.id}
              {...productLink(model.id)}
              className="block text-sm underline underline-offset-4 mt-2"
            >
              {storeText("Aceeași melodie, alt model")} · {storeText(model.shortName || model.name)}
            </Link>
          ))}
          <ProductShare id={product.id} name={product.name} tagline={product.tagline} />
        </div>
      </div>

      <article className="product-about-card" aria-labelledby="product-story-title">
        <p className="catalog-eyebrow">{storeText("Descoperă modelul")}</p>
        <h2 id="product-story-title">{storeText("Povestea cutiuței")}</h2>
        {product.editorial ? (
          <>
            <div className="product-about-card__chapters">
              <section>
                <h3>{storeText("Într-o poveste Cutiuța Magică")}</h3>
                <p>{storeText(product.editorial.story)}</p>
              </section>
              <section>
                <h3>{storeText("Despre melodia cutiuței")}</h3>
                <p>{storeText(product.editorial.melody)}</p>
              </section>
              <section>
                <h3>{storeText("Cum o folosești")}</h3>
                <p>{storeText(product.editorial.use)}</p>
              </section>
            </div>
            <div className="product-about-card__practical">
              <ProductOperation mechanismType={product.mechanismType} />
              <section>
                <h3>{storeText("Pentru cine o alegi")}</h3>
                <p>{storeText(product.editorial.gift)}</p>
              </section>
            </div>
            <p className="product-about-card__closing">{storeText(product.editorial.closing)}</p>
          </>
        ) : (
          <div className="product-about-card__fallback">
            <p>{storeText(product.description)}</p>
            <p>{storeText(product.story)}</p>
            <div className="product-about-card__practical">
              <ProductOperation mechanismType={product.mechanismType} />
            </div>
          </div>
        )}
        <ProductEncyclopedia key={product.id} product={product} />
        <p className="product-about-card__documents">
          <Link to="/livrare">{storeText("Livrare și costuri")}</Link>
          {" · "}
          <Link to="/retur">{storeText("Retur și garanție")}</Link>
        </p>
        <ProductMakingNote />
      </article>

      <div className="product-world-afterstory">
        <div className="product-world-afterstory__scene" aria-hidden>
          <span className="product-world-afterstory__horizon" />
        </div>
        <ProductDiscovery product={product} />
        <ProductReviews
          key={product.id}
          slug={product.id}
          name={product.name}
          products={products
            .filter(({ availability }) => availability !== "coming_soon")
            .map(({ id, name: productName }) => ({ id, name: productName }))}
          initial={reviews}
        />

        {experienceQuery.data?.animation && (
          <ProductAnimation animation={experienceQuery.data.animation} productName={product.name} />
        )}

        {related.length > 0 && (
          <section className="product-related-section max-w-7xl mx-auto px-4">
            <h2 className="font-display text-3xl mb-6 text-center">
              {storeText("Și acestea îți pot plăcea")}
            </h2>
            <ProductCardCarousel
              products={related}
              ariaLabel="Alte cutiuțe care ți-ar putea plăcea"
              compact
              continuous
              hideArrows
            />
          </section>
        )}
      </div>

      {zoomOpen && (
        <FeatureBoundary
          name="Galeria foto"
          fallback={
            <div
              role="dialog"
              aria-modal="true"
              aria-label={storeText("Fotografie produs")}
              className="fixed inset-0 z-[100] grid place-content-center gap-4 bg-black/95 p-6 text-center text-white"
            >
              <img
                src={currentImage.src}
                alt={storeText(product.name)}
                className="max-h-[75vh] max-w-full object-contain"
              />
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="rounded-lg border border-white/50 px-4 py-3"
              >
                {storeText("Închide fotografiile")}
              </button>
            </div>
          }
        >
          <ProductLightbox
            images={gallery}
            index={active}
            productName={product.name}
            onClose={() => setZoomOpen(false)}
            onIndexChange={setActive}
          />
        </FeatureBoundary>
      )}
      {available && (
        <ProductMobileBuyBar
          product={product}
          quantity={qty}
          extraBani={extraBani}
          promotion={promotion}
          onQuantityChange={setQty}
          onAdd={(event) => addProductToCart(event)}
        />
      )}
    </ProductWorld>
  );
}
