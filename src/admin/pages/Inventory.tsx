import { useEffect, useMemo, useRef, useState } from "react";
import { useWorkspaceActive } from "@/admin/workspace-activity";
import { workspaceHref } from "@/lib/admin-workspaces";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Boxes,
  CircleAlert,
  PackageCheck,
  RefreshCw,
  Search,
  ShieldCheck,
  Warehouse,
  X,
} from "lucide-react";
import { getAdminInventoryProducts } from "@/lib/admin.functions";
import type { AdminProduct } from "@/lib/admin-contracts";
import { localProductPhoto } from "@/lib/catalog-products";
import { stableProductImageSource } from "@/lib/product-image-source";
import { ProductImage } from "@/components/site/ProductImage";
import { ProductInventory } from "./ProductInventory";

function stockTone(product: AdminProduct): string {
  if (!product.inventoryTracked) return "border-slate-600/60 bg-slate-800/50 text-slate-300";
  if ((product.stock ?? 0) === 0) return "border-red-500/30 bg-red-500/10 text-red-300";
  if ((product.stock ?? 0) <= 3) return "border-amber-500/30 bg-amber-500/10 text-amber-300";
  return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
}

export default function Inventory({
  embedded = false,
  selectedProductId,
  onProductChange,
  onSupply,
}: {
  embedded?: boolean;
  selectedProductId?: string | null;
  onProductChange?: (id: string | null) => void;
  onSupply?: (id: string) => void;
}) {
  const active = useWorkspaceActive();
  const Heading = embedded ? "h2" : "h1";
  const fetchProducts = useServerFn(getAdminInventoryProducts);
  const productsQuery = useQuery({
    queryKey: ["admin", "inventory-products"],
    queryFn: () => fetchProducts(),
    staleTime: 20_000,
    enabled: active,
  });
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [exhausted, setExhausted] = useState(false);
  const editor = useRef<HTMLElement>(null);
  function openEditor(id: string, empty: boolean) {
    setExhausted(empty);
    setSelectedId(id);
    onProductChange?.(id);
  }
  useEffect(() => {
    if (!selectedId) return;
    const frame = requestAnimationFrame(() => {
      editor.current?.focus({ preventScroll: true });
      editor.current?.scrollIntoView({ block: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedId, exhausted]);
  useEffect(() => {
    if (selectedProductId !== undefined) setSelectedId(selectedProductId);
  }, [selectedProductId]);
  const products = useMemo(
    () => productsQuery.data?.products ?? [],
    [productsQuery.data?.products],
  );
  const normalizedSearch = search.trim().toLocaleLowerCase("ro-RO");
  const filtered = products.filter(
    (product) =>
      !normalizedSearch ||
      [
        product.name,
        product.sku,
        product.internalCode ?? "",
        product.merchantReference ?? "",
        product.catalogCategory,
      ].some((value) => value.toLocaleLowerCase("ro-RO").includes(normalizedSearch)),
  );
  const locations = productsQuery.data?.locations ?? [];
  const tracked = products.filter((product) => product.inventoryTracked);
  const stats = {
    available: tracked.reduce((total, product) => total + (product.stock ?? 0), 0),
    tracked: tracked.length,
    low: tracked.filter((product) => (product.stock ?? 0) > 0 && (product.stock ?? 0) <= 3).length,
    empty: tracked.filter((product) => (product.stock ?? 0) === 0).length,
  };

  return (
    <div className="space-y-3 md:space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {!embedded && (
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-cyan-300">
              Exclusiv intern
            </p>
          )}
          <Heading className="mt-1 text-xl font-bold text-white md:text-2xl">
            Stocuri și depozite
          </Heading>
          {!embedded && (
            <p className="mt-1 max-w-2xl text-xs text-slate-400 md:text-sm">
              Alertele de stoc se verifică orar. Primești un e-mail când stocul disponibil al unei
              variante ajunge la 7 bucăți, apoi la pragul critic de 3 bucăți.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => productsQuery.refetch()}
          disabled={productsQuery.isFetching}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${productsQuery.isFetching ? "animate-spin" : ""}`} />
          Reîncarcă
        </button>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Disponibile", value: stats.available, icon: Boxes, color: "text-cyan-300" },
          {
            label: "Produse urmărite",
            value: stats.tracked,
            icon: ShieldCheck,
            color: "text-emerald-300",
          },
          { label: "Stoc redus", value: stats.low, icon: CircleAlert, color: "text-amber-300" },
          { label: "Stoc epuizat", value: stats.empty, icon: Warehouse, color: "text-red-300" },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="glass-card rounded-xl p-3 md:p-4">
              <Icon className={`mb-2 h-4 w-4 ${item.color}`} />
              <p className="text-xl font-bold tabular-nums text-white md:text-2xl">{item.value}</p>
              <p className="mt-1 text-xs text-slate-400">{item.label}</p>
            </div>
          );
        })}
      </div>

      <div className="glass-card rounded-xl p-3 md:p-4">
        <label className="relative block">
          <span className="sr-only">Caută produsul pentru stoc</span>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Nume, SKU, cod sau categorie…"
            className="w-full rounded-lg border border-slate-700 bg-slate-950/60 py-2.5 pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
          />
        </label>
      </div>

      {productsQuery.isError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
          Stocurile nu au putut fi încărcate. Verifică sesiunea și încearcă din nou.
        </div>
      )}

      {productsQuery.isLoading ? (
        <div className="py-14 text-center text-sm text-slate-400">Se încarcă stocurile…</div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/25">
          <div className="hidden grid-cols-[minmax(0,1fr)_130px_120px] gap-4 border-b border-slate-800 px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500 md:grid">
            <span>Produs</span>
            <span>Stoc intern</span>
            <span className="text-right">Acțiune</span>
          </div>
          {filtered.map((product) => {
            const imageSrc = stableProductImageSource(
              product.imageUrl || localProductPhoto(product.slug) || "",
            );
            return (
              <article key={product.id} className="border-b border-slate-800 last:border-0">
                <div className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_minmax(160px,.55fr)_minmax(120px,auto)] md:items-center">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="grid h-11 w-11 flex-none place-items-center overflow-hidden rounded-lg border border-slate-700 bg-slate-900">
                      {imageSrc ? (
                        <ProductImage
                          src={imageSrc}
                          alt=""
                          width={44}
                          height={44}
                          thumbnail
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <PackageCheck className="h-5 w-5 text-slate-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-slate-100">
                        {product.name}
                      </h2>
                      <p className="mt-1 truncate font-mono text-[10px] text-slate-500">
                        {product.sku} · {product.internalCode}
                      </p>
                    </div>
                  </div>
                  <div>
                    <span
                      className={`inline-flex rounded-lg border px-2.5 py-1.5 text-xs font-semibold tabular-nums ${stockTone(product)}`}
                    >
                      {product.inventoryTracked
                        ? `${product.stock ?? 0} disponibile`
                        : "Neconfigurat"}
                    </span>
                    <ul className="mt-1 grid gap-1 text-[11px] text-slate-300">
                      {locations
                        .filter((location) => location.productId === product.id)
                        .map((location) => (
                          <li key={location.id}>
                            {location.stockGroup === "store" ? "Magazin" : "Depozit"} ·{" "}
                            {location.name}:{" "}
                            <strong className="tabular-nums">
                              {location.available ?? <span aria-label="Neconfigurat">—</span>}
                            </strong>
                          </li>
                        ))}
                    </ul>
                  </div>
                  <div className="flex flex-wrap gap-2 md:justify-end">
                    <button
                      type="button"
                      aria-expanded={selectedId === product.id && !exhausted}
                      onClick={() => openEditor(product.id, false)}
                      className="rounded-lg bg-cyan-300 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-200"
                    >
                      Setează stocul
                    </button>
                    <button
                      type="button"
                      aria-expanded={selectedId === product.id && exhausted}
                      onClick={() => openEditor(product.id, true)}
                      className="rounded-lg border border-rose-300/30 px-3 py-2 text-xs font-medium text-rose-200 hover:bg-rose-300/10"
                    >
                      Stoc epuizat
                    </button>
                  </div>
                </div>
                {selectedId === product.id && (
                  <section
                    ref={editor}
                    tabIndex={-1}
                    aria-label={`Editor stoc ${product.name}`}
                    className="glass-card mx-3 mb-3 rounded-xl border border-cyan-400/20 p-3 outline-none md:p-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan-300">
                          Ajustare internă
                        </p>
                        <h2 className="mt-1 text-lg font-semibold text-white">{product.name}</h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(null);
                          onProductChange?.(null);
                        }}
                        className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:text-white"
                        aria-label="Închide editorul de stoc"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-3 text-sm">
                      <button
                        type="button"
                        onClick={() => onSupply?.(product.id)}
                        className="rounded-lg border border-cyan-300/30 px-3 py-2 text-cyan-200"
                      >
                        Caută furnizori pentru acest produs
                      </button>
                      <a
                        href={workspaceHref("identification", { product: product.id })}
                        className="rounded-lg border border-slate-600 px-3 py-2 text-slate-200"
                      >
                        Recepții, loturi și etichete →
                      </a>
                    </div>
                    <ProductInventory
                      key={`${product.id}:${exhausted}`}
                      productId={product.id}
                      exhausted={exhausted}
                      defaultTracked
                    />
                  </section>
                )}
              </article>
            );
          })}
          {!filtered.length && (
            <p className="p-8 text-center text-sm text-slate-500">
              Nu există produse pentru filtrul ales.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
