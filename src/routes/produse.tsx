import { storeSchema } from "@/i18n/store-schema";
import { storeText } from "@/i18n/storefront";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  BookOpen,
  Heart,
  Gift,
  Search,
  X,
  ArrowRight,
  ArrowUpRight,
  Check,
  Music2,
  Sparkles,
} from "lucide-react";
import { isAvailable } from "@/data/products";
import { loadStorefrontPricing } from "@/lib/storefront-pricing";
import {
  CATALOG_FILTER_KEY,
  savedCatalogFilters,
  catalogCollections,
  filterCatalog,
  validateCatalogSearch,
  featuredKitten,
  type CatalogSearch,
} from "@/lib/catalog-filters";
import { collectionFor } from "@/lib/collections";
import { useShop } from "@/store/shop";
import { getPublicReviewRatings } from "@/lib/reviews.functions";
import { ProductCard } from "@/components/site/ProductCard";
import { ProductCardCarousel } from "@/components/site/ProductCardCarousel";
import { hasSearchParameters } from "@/lib/seo-search-visibility";
import { seoHead } from "@/lib/seo-head";
import { productPath } from "@/lib/product-url";

const CATALOG_URL = "https://cutiutamagica.eu/produse";
const collectionIcons = { story: BookOpen, emotion: Heart, dedicated: Gift };

export const Route = createFileRoute("/produse")({
  validateSearch: validateCatalogSearch,
  component: ProductsPage,
  loader: async ({ context }) => {
    const [pricing, ratings] = await Promise.all([
      loadStorefrontPricing(context.queryClient),
      getPublicReviewRatings().catch(() => null),
    ]);
    return { ...pricing, ratings };
  },
  head: ({ loaderData, match }) => {
    const seo = seoHead({
      title: "Cutii muzicale din lemn cu manivelă | Cutiuța Magică",
      description:
        "Compară cutiile muzicale din lemn după preț, melodie și stoc. Ascultă Pisicuță și Lună și verifică opțiunile de livrare rapidă în România.",
      path: "/produse",
      robots: hasSearchParameters("/produse", Object.keys(match.search))
        ? "noindex, follow"
        : undefined,
      image: "/partajare/produse.jpg",
      imageAlt: "Cutiuțe muzicale într-un decor de lectură, colecție și daruri",
    });
    return {
      ...seo,
      scripts: [
        {
          type: "application/ld+json",
          children: storeSchema({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "CollectionPage",
                "@id": `${CATALOG_URL}#page`,
                name: "Cutiuțe muzicale cu manivelă",
                url: CATALOG_URL,
                inLanguage: "ro-RO",
                isPartOf: { "@id": "https://cutiutamagica.eu/#website" },
                primaryImageOfPage: "https://cutiutamagica.eu/scenes/catalog-atelier.webp",
                mainEntity: {
                  "@type": "ItemList",
                  numberOfItems: loaderData?.catalog.length ?? 0,
                  itemListElement: [...(loaderData?.catalog ?? [])]
                    .sort(
                      (a, b) =>
                        Number(b.availability === "available") -
                          Number(a.availability === "available") ||
                        featuredKitten(a.slug, a.availability === "available") -
                          featuredKitten(b.slug, b.availability === "available") ||
                        a.sortOrder - b.sortOrder,
                    )
                    .map((product, index) => ({
                      "@type": "ListItem",
                      position: index + 1,
                      url: `https://cutiutamagica.eu${productPath(product.slug)}`,
                      name: product.name,
                      image: product.imageUrl
                        ? product.imageUrl.startsWith("http")
                          ? product.imageUrl
                          : `https://cutiutamagica.eu${product.imageUrl}`
                        : undefined,
                    })),
                },
              },
              {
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
                    name: "Cutiuțe muzicale",
                    item: CATALOG_URL,
                  },
                ],
              },
            ],
          }).replace(/</g, "\\u003c"),
        },
      ],
    };
  },
});

function ProductsPage() {
  const { products } = useShop();
  const { ratings } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const restoredFilters = useRef(false);
  useEffect(() => {
    try {
      if (!restoredFilters.current) {
        restoredFilters.current = true;
        if (!window.location.search) {
          const saved = savedCatalogFilters(localStorage.getItem(CATALOG_FILTER_KEY));
          if (saved && (saved.collection || saved.available)) {
            void navigate({ search: saved, replace: true, resetScroll: false });
            return;
          }
        }
      }
      localStorage.setItem(
        CATALOG_FILTER_KEY,
        JSON.stringify({
          at: Date.now(),
          filters: { collection: search.collection, available: search.available },
        }),
      );
    } catch {
      /* Optional storage. */
    }
  }, [search.collection, search.available, navigate]);
  const urlQuery = search.q ?? "";
  const [queryState, setQueryState] = useState({ url: urlQuery, value: urlQuery });
  // Adjust before the input commits, so a delayed effect cannot erase fresh typing
  // after Clear/Back/Forward. Keystrokes themselves never navigate.
  if (queryState.url !== urlQuery) setQueryState({ url: urlQuery, value: urlQuery });
  const query = queryState.url === urlQuery ? queryState.value : urlQuery;
  const setQuery = (value: string) => setQueryState({ url: urlQuery, value });
  const searchInput = useRef<HTMLInputElement>(null);
  const searchValueCaptured = useRef(false);
  const captureSearchInput = useCallback((input: HTMLInputElement | null) => {
    searchInput.current = input;
    if (!input || searchValueCaptured.current) return;
    searchValueCaptured.current = true;
    // React preserves a dirty input during hydration. Capture it at commit,
    // before another render can replace text typed while scripts were loading.
    const value = input.value;
    setQueryState((current) => (current.value === value ? current : { ...current, value }));
  }, []);
  const filters = useMemo(() => ({ ...search, q: query }), [search, query]);
  const list = useMemo(() => filterCatalog(products, filters, storeText), [products, filters]);
  const available = list.filter(isAvailable);
  const upcoming = list.filter((product) => !isAvailable(product));
  const filtered = Boolean(query || search.collection || search.available);
  const activeCollection = catalogCollections.find((c) => c.id === search.collection);
  const update = (next: CatalogSearch, replace = false) => {
    void navigate({ search: next, replace, resetScroll: false });
  };
  const showAll = () => {
    setQuery("");
    update({});
  };

  return (
    <div className="catalog-world" data-collection={search.collection ?? "all"}>
      <section className="catalog-intro" aria-labelledby="catalog-title">
        <picture className="catalog-scenery" aria-hidden="true">
          <source
            media="(max-width: 640px)"
            type="image/avif"
            srcSet="/scenes/catalog-atelier-mobile.avif"
          />
          <source media="(max-width: 640px)" srcSet="/scenes/catalog-atelier-mobile.webp" />
          <source type="image/avif" srcSet="/scenes/catalog-atelier.avif" />
          <img
            src="/scenes/catalog-atelier.webp"
            width="1672"
            height="941"
            alt=""
            fetchPriority="high"
          />
        </picture>
        <div className="catalog-intro-copy">
          <span className="catalog-eyebrow">
            <Music2 size={14} aria-hidden="true" />
            {storeText(" Lemn · manivelă · melodie")}
          </span>
          <h1 id="catalog-title">
            {storeText("Cutiuțe muzicale ")}
            <em>{storeText("din lemn cu manivelă")}</em>
          </h1>
          <p>
            {storeText(
              "Explorează cutiuțe muzicale din lemn, cu manivelă. Alege după melodie, temă sau persoana căreia vrei să-i dăruiești un moment.",
            )}
          </p>
          <span className="catalog-intro-note">
            {storeText("Vrei un cadou cu fotografia ta?")}{" "}
            <Link to="/personalizeaza" className="underline">
              {storeText("Personalizează Cutiuța")}
            </Link>
          </span>
        </div>
      </section>

      <div className="catalog-content" id="catalog-alegere">
        <section aria-labelledby="catalog-collections-title">
          <div className="catalog-section-heading catalog-section-heading--collections">
            <div>
              <span className="catalog-eyebrow">{storeText("Trei feluri de a dărui magie")}</span>
              <h2 id="catalog-collections-title">{storeText("Unde începe povestea ta?")}</h2>
            </div>
          </div>
          <div
            className="catalog-collections"
            role="group"
            aria-label={storeText("Alege o colecție")}
          >
            {catalogCollections.map((collection, index) => {
              const Icon = collectionIcons[collection.id];
              const count = products.filter((p) => collectionFor(p) === collection.id).length;
              return (
                <button
                  key={collection.id}
                  type="button"
                  className="catalog-collection"
                  data-collection={collection.id}
                  aria-pressed={search.collection === collection.id}
                  aria-label={storeText(collection.title) + ". " + storeText(collection.detail)}
                  onClick={() =>
                    update({
                      ...filters,
                      collection: search.collection === collection.id ? undefined : collection.id,
                    })
                  }
                >
                  <span className="catalog-collection-top">
                    <Icon size={23} aria-hidden="true" />
                    <span>
                      0{storeText(index + 1)} / {storeText(count)}{" "}
                      {storeText(count === 1 ? "model" : "modele")}
                    </span>
                  </span>
                  <strong>{storeText(collection.title)}</strong>
                  <span className="catalog-collection-subtitle">
                    {storeText(collection.subtitle)}
                  </span>
                  <span className="catalog-collection-action">
                    {storeText(
                      search.collection === collection.id
                        ? "Colecție selectată"
                        : "Explorează colecția",
                    )}
                    <ArrowRight size={15} aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="catalog-browser" aria-labelledby="catalog-results-title">
          <form
            className="catalog-search-bar"
            role="search"
            aria-label={storeText("Caută în colecții")}
            onSubmit={(event) => {
              event.preventDefault();
              update({
                ...filters,
                q: query.trim() || undefined,
              });
            }}
          >
            <div className="catalog-search-field">
              <Search size={19} aria-hidden="true" />
              <label>
                <span>{storeText("Găsește melodia unui cadou")}</span>
                <input
                  ref={captureSearchInput}
                  type="search"
                  name="q"
                  value={query}
                  maxLength={100}
                  autoComplete="off"
                  spellCheck={false}
                  aria-controls="catalog-results"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={storeText("Harry Potter, Sunshine, pisicuță…")}
                />
              </label>
              {query && (
                <button
                  type="button"
                  aria-label={storeText("Șterge căutarea")}
                  onClick={() => {
                    setQuery("");
                    update({ ...search, q: undefined }, true);
                    searchInput.current?.focus();
                  }}
                >
                  <X size={18} />
                </button>
              )}
            </div>
            <label className="catalog-availability">
              <input
                type="checkbox"
                className="sr-only"
                name="available"
                checked={Boolean(search.available)}
                onChange={(event) =>
                  update({ ...filters, available: event.target.checked ? true : undefined })
                }
              />
              <span className="catalog-availability-mark" aria-hidden="true">
                <Check size={14} />
              </span>
              <span>{storeText("Disponibile acum")}</span>
            </label>
            <button type="submit" className="catalog-search-submit">
              {storeText("Caută")}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>
          <p className="catalog-pricing-note">
            {storeText(
              "Prețul și economia se actualizează pentru cantitatea aleasă. Ofertele pentru produse combinate se verifică în coș.",
            )}
          </p>
          <div className="catalog-result-heading" id="catalog-results">
            <div>
              <h2 id="catalog-results-title">
                {storeText(activeCollection?.title ?? "Toate cutiuțele muzicale")}
              </h2>
              <p role="status" aria-live="polite" aria-atomic="true">
                {storeText(list.length)}{" "}
                {storeText(list.length === 1 ? "model găsit" : "modele găsite")}
                {query.trim() && (
                  <>
                    {" "}
                    {storeText("pentru")} „{query.trim()}”
                  </>
                )}{" "}
                · {storeText(available.length)} {storeText("disponibile acum")}
              </p>
            </div>
            {filtered && (
              <button type="button" className="catalog-reset" onClick={showAll}>
                <X size={15} aria-hidden="true" />
                {storeText(" Resetează filtrele")}
              </button>
            )}
          </div>
          {available.length > 0 && (
            <div className="catalog-grid">
              {available.map((product, index) => (
                <div
                  className="catalog-product"
                  data-collection={collectionFor(product)}
                  key={product.id}
                >
                  <span className="catalog-product-collection">
                    {storeText(
                      catalogCollections.find((c) => c.id === collectionFor(product))?.title,
                    )}
                  </span>
                  <ProductCard
                    product={product}
                    index={index}
                    variant="solid"
                    layout="catalog"
                    rating={ratings?.[product.id]}
                  />
                </div>
              ))}
            </div>
          )}
          <p className="catalog-guide-entry">
            <span>{storeText("Cauți un cadou pentru o ocazie specială?")}</span>
            <Link to="/cadouri">
              {storeText("Descoperă ghidurile de cadouri")}
              <ArrowUpRight size={15} aria-hidden />
            </Link>
          </p>
          {upcoming.length > 0 && (
            <section className="catalog-upcoming" aria-labelledby="catalog-upcoming-title">
              <div className="catalog-section-heading">
                <div>
                  <span className="catalog-eyebrow">
                    <Sparkles size={14} aria-hidden="true" />
                    {storeText(" Povești de așteptat")}
                  </span>
                  <h2 id="catalog-upcoming-title">{storeText("Magia care urmează")}</h2>
                  <p>
                    {storeText(
                      "Modele în pregătire sau care revin în colecție. Deschide cutiuța preferată pentru detalii.",
                    )}
                  </p>
                </div>
              </div>
              <ProductCardCarousel
                products={upcoming}
                ratings={ratings ?? undefined}
                ariaLabel="Produsele din Magia care urmează"
                hideArrows
                autoAdvance={false}
                renderMeta={(product) => (
                  <span className="catalog-product-collection">
                    {storeText(
                      catalogCollections.find((c) => c.id === collectionFor(product))?.title,
                    )}
                  </span>
                )}
              />
            </section>
          )}
          {list.length === 0 && (
            <div className="catalog-empty">
              <Search size={30} aria-hidden="true" />
              <h3>{storeText("Încă nu am găsit această poveste.")}</h3>
              <p>{storeText("Încearcă numele melodiei sau explorează toate cutiuțele.")}</p>
              <button type="button" className="catalog-gold-button" onClick={showAll}>
                {storeText("Afișează toate cutiuțele ")}
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
        <aside className="catalog-closing">
          <Music2 size={28} aria-hidden="true" />
          <div>
            <h2>{storeText("Magia începe cu o simplă rotire.")}</h2>
            <p>
              {storeText(
                "Lemn gravat, capac cu poveste și mecanism metalic. Fără baterii, fără aplicație.",
              )}
            </p>
          </div>
          <Link to="/despre-cutiuta" className="catalog-all-button">
            {storeText("Descoperă cutiuța ")}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </aside>
      </div>
    </div>
  );
}
