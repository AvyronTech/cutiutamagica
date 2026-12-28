import { useState } from "react";
import { AudioLines, Boxes, ChevronRight, Package } from "lucide-react";
import type { WorkshopStockOverview, WorkshopStockVariant } from "@/lib/workshop-stock";
import type { Recipe, StockMaterial } from "./WorkshopMaterials";

const filters = [
  ["box", "Cutiuțe"],
  ["workshop-mechanism", "Mecanisme Atelier"],
  ["materials", "Piese și consumabile"],
] as const;
const normalise = (value: string) =>
  value
    .toLocaleLowerCase("ro")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
const audioStatus: Record<WorkshopStockVariant["audio"], string> = {
  approved: "Audiție aprobată",
  unavailable: "Audiție nepublicată",
  missing: "Fără fișier asociat",
};

function StockMetrics({ values }: { values: Array<[string, string | number]> }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {values.map(([label, value]) => (
        <div key={label} className="rounded-lg bg-slate-950/45 px-3 py-2">
          <dt className="text-xs text-slate-400">{label}</dt>
          <dd className="mt-1 font-semibold tabular-nums text-slate-100">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function WorkshopStock({
  overview,
  materials,
  recipes,
  onSelectMaterial,
}: {
  overview: WorkshopStockOverview;
  materials: StockMaterial[];
  recipes: Recipe[];
  onSelectMaterial: (id: string) => void;
}) {
  const [filter, setFilter] = useState<(typeof filters)[number][0]>("box");
  const [search, setSearch] = useState("");
  const q = normalise(search.trim());
  const matches = (values: (string | null)[]) =>
    !q || normalise(values.filter(Boolean).join(" ")).includes(q);
  const owners = new Map(overview.variants.map((item) => [item.slug, item.name]));
  const usage = new Map(overview.materialConsumption.map(({ id, consumed }) => [id, consumed]));
  const variants = overview.variants.filter(
    (item) => item.kind === filter && matches([item.name, item.melody, item.sku]),
  );
  const workshopMaterials = materials.filter(
    ({ id }) => !/^extra-(body|mechanism)-(fairy|starwars-dad|hp-always)$/.test(id),
  );
  const parts = workshopMaterials
    .map((material) => ({
      ...material,
      uses: recipes
        .filter((recipe) => recipe.material_id === material.id)
        .map((recipe) => {
          const [family, service, slug] = recipe.subject.split(":");
          if (family === "extra" && slug)
            return (
              (service === "extra-body" ? "Corp fără mecanism · " : "Mecanism separat · ") +
              (owners.get(slug) ?? slug)
            );
          if (family === "body") return "Atelier · " + (owners.get(service) ?? service);
          return (
            {
              "studio-wrap": "Ambalaj premium",
              "studio-fragrance": "Parfum de atelier",
              "studio-exterior": "Imagine pe ambele fețe",
              "studio-restore": "Restaurare foto",
            }[family] ?? recipe.subject
          );
        }),
    }))
    .filter((material) => matches([material.name, material.code, ...material.uses]));
  const visibleCount = filter === "materials" ? parts.length : variants.length;
  return (
    <section
      id="stocuri-atelier"
      aria-labelledby="stocuri-atelier-title"
      className="scroll-mt-24 min-w-0 space-y-4 rounded-xl border border-slate-700/80 bg-[#101a2b] p-3 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <Boxes className="mt-0.5 size-5 shrink-0 text-violet-300" aria-hidden />
        <div>
          <h3 id="stocuri-atelier-title" className="text-lg font-semibold">
            Stocuri, piese și melodii
          </h3>
          <p className="mt-1 text-sm text-slate-400">
            O cutiuță folosită și ca sursă de mecanism apare o singură dată. Disponibilul scade
            rezervările și, unde există, stocul de siguranță.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Tip de stoc">
        {filters.map(([id, label]) => {
          const count =
            id === "materials"
              ? workshopMaterials.length
              : overview.variants.filter(({ kind }) => kind === id).length;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
              className="min-h-10 rounded-lg border border-slate-700 px-3 text-sm text-slate-300 aria-pressed:border-violet-300/50 aria-pressed:bg-violet-400/15 aria-pressed:text-violet-100 focus-visible:outline focus-visible:outline-violet-300"
            >
              {label} <span className="ml-1 tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <label className="w-full max-w-sm text-sm text-slate-300">
          Caută după denumire, melodie sau cod
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
            className="mt-1 block min-h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 focus-visible:outline focus-visible:outline-violet-300"
          />
        </label>
        <p role="status" className="text-xs text-slate-400">
          {visibleCount} {visibleCount === 1 ? "rezultat" : "rezultate"}
        </p>
      </div>
      {visibleCount === 0 && (
        <p className="rounded-lg bg-slate-950/45 p-3 text-sm text-slate-300">
          Niciun rezultat pentru filtrele alese.
        </p>
      )}
      <div className="grid gap-3 xl:grid-cols-2">
        {filter !== "materials"
          ? variants.map((item) => <VariantCard key={item.id} item={item} />)
          : parts.map((material) => (
              <article
                key={material.id}
                className="min-w-0 space-y-3 rounded-xl border border-slate-700 bg-slate-900 p-3"
              >
                <div>
                  <h4 className="font-semibold text-slate-100">{material.name}</h4>
                  <p className="break-all font-mono text-xs text-slate-400">
                    {material.code} · {material.unit}
                  </p>
                </div>
                {material.uses.length > 0 && (
                  <p className="text-xs text-slate-300">
                    {[...new Set(material.uses)].join(" / ")}
                  </p>
                )}
                <StockMetrics
                  values={[
                    ["Fizic", material.on_hand],
                    ["Rezervat", material.reserved],
                    ["Disponibil", material.on_hand - material.reserved],
                    ["Consum înregistrat", usage.get(material.id) ?? 0],
                  ]}
                />
                <a
                  href="#materiale-atelier"
                  onClick={() => onSelectMaterial(material.id)}
                  className="inline-flex min-h-10 items-center text-sm text-violet-200 underline underline-offset-2"
                >
                  Deschide fișa materialului <ChevronRight className="size-4" aria-hidden />
                </a>
              </article>
            ))}
      </div>
    </section>
  );
}

function VariantCard({ item }: { item: WorkshopStockVariant }) {
  const verified = item.compatibility.filter((entry) => entry.verified);
  const awaiting = item.compatibility.filter((entry) => !entry.verified);
  return (
    <article className="min-w-0 space-y-3 rounded-xl border border-slate-700 bg-slate-900 p-3">
      <div className="flex items-start gap-2">
        <Package className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
        <div className="min-w-0">
          <h4 className="font-semibold text-slate-100">{item.name}</h4>
          <p className="break-all text-xs text-slate-400">
            {item.sku}
            {item.status !== "active" ? " · Variantă inactivă" : ""}
          </p>
        </div>
      </div>
      {item.melody && (
        <div className="flex items-start gap-2 text-sm text-slate-300">
          <AudioLines className="mt-0.5 size-4 shrink-0 text-violet-300" aria-hidden />
          <div>
            <p>{item.melody}</p>
            <p className="text-xs text-slate-400">
              {audioStatus[item.audio]}
              {item.audioSeconds ? ` · ${item.audioSeconds} s` : ""}
            </p>
          </div>
        </div>
      )}
      <StockMetrics
        values={[
          ["Fizic", item.locations ? item.physical : "—"],
          ["Rezervat", item.locations ? item.reserved : "—"],
          ["Disponibil fizic", item.locations ? item.available : "—"],
          ["Consum din rezervări", item.consumed],
        ]}
      />
      {(!item.locations || item.inventoryPolicy !== "deny" || item.safety > 0) && (
        <ul className="text-xs text-slate-400">
          {!item.locations && <li>Niciun sold la o locație activă.</li>}
          {item.inventoryPolicy !== "deny" && (
            <li>
              {item.inventoryPolicy === "untracked"
                ? "Stoc neadministrat numeric."
                : "Vânzarea poate continua la stoc zero."}
            </li>
          )}
          {item.safety > 0 && <li>Stoc de siguranță {item.safety} buc.</li>}
        </ul>
      )}
      {item.compatibility.length > 0 && (
        <div className="space-y-1 text-xs text-slate-300">
          {item.kind === "box" && <p>Același SKU servește și ca sursă pentru mecanism.</p>}
          {verified.length > 0 && (
            <p>
              <strong className="text-emerald-300">Compatibil verificat</strong> ·{" "}
              {verified.map((entry) => entry.name).join(", ")}
            </p>
          )}
          {awaiting.length > 0 && (
            <p>
              <strong className="text-slate-400">De verificat</strong> ·{" "}
              {awaiting.map((entry) => entry.name).join(", ")}
            </p>
          )}
        </div>
      )}
      <a
        href={`/admin/products/${encodeURIComponent(item.productId)}#technical`}
        className="inline-flex min-h-10 items-center text-sm text-violet-200 underline underline-offset-2"
      >
        Fișa de stoc a produsului <ChevronRight className="size-4" aria-hidden />
      </a>
    </article>
  );
}
