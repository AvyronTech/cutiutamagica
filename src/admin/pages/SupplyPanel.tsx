import { lazy, useState, useRef, useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAdminInventoryProducts } from "@/lib/admin.functions";
import { workspaceHref, type WorkspaceSearch } from "@/lib/admin-workspaces";
import { AdminAccessContext } from "../access-context";
import { useWorkspaceActive } from "../workspace-activity";
import { SupplyDirectory } from "./SupplyDirectory";
const GrowthSettings = lazy(() => import("./GrowthSettings"));
const SupplierResearch = lazy(() => import("./SupplierResearch"));
export default function SupplyPanel({
  search,
  onChange,
}: {
  search: WorkspaceSearch<"inventory">;
  onChange: (search: WorkspaceSearch<"inventory">) => void;
}) {
  const active = useWorkspaceActive();
  const permissions = useContext(AdminAccessContext);
  const canResearch =
    permissions.includes("catalog.read") && permissions.includes("integrations.read");
  const [research, setResearch] = useState(false);
  const [showConnection, setShowConnection] = useState(false);
  const connection = useRef<HTMLDetailsElement>(null);
  const load = useServerFn(getAdminInventoryProducts);
  const query = useQuery({
    queryKey: ["admin", "inventory-products"],
    queryFn: () => load(),
    staleTime: 20_000,
    enabled: active && research,
  });
  const products = query.data?.products ?? [];
  const selected = products.find((product) => product.id === search.product);
  return (
    <div className="min-w-0 space-y-5">
      <SupplyDirectory kind="supplier" />
      <details
        className="min-w-0 rounded-xl border border-slate-700 bg-slate-950/25 p-4"
        onToggle={(e) => setResearch(e.currentTarget.open)}
      >
        <summary className="cursor-pointer text-sm font-semibold text-slate-100">
          Cercetare furnizori
        </summary>
        {research && (
          <div className="mt-4 min-w-0 space-y-4">
            <section className="rounded-xl border border-slate-700 bg-slate-950/30 p-4 md:p-5">
              <h2 className="text-lg font-semibold text-white">Căutare opțională în catalog</h2>
              <p className="mt-1 text-sm text-slate-400">
                Poți verifica sursele unui model sau continua cu recepția și etichetele. Fișele
                furnizorilor sunt independente de selecție.
              </p>
              <label className="mt-4 block text-sm text-slate-200">
                Produs din catalog
                <select
                  value={selected?.id ?? ""}
                  onChange={(event) =>
                    onChange({ ...search, product: event.target.value || undefined })
                  }
                  className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-900 p-3 text-sm text-white"
                >
                  <option value="">Selectează produsul</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} · {product.sku}
                    </option>
                  ))}
                </select>
              </label>
              {query.isError && (
                <p role="alert" className="mt-3 text-sm text-rose-200">
                  Catalogul nu poate fi încărcat.{" "}
                  <button type="button" onClick={() => query.refetch()} className="underline">
                    Reîncearcă
                  </button>
                </p>
              )}
              {selected && (
                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  <a
                    className="rounded-lg border border-amber-200/30 px-3 py-2 text-amber-100"
                    href={workspaceHref("identification", { product: selected.id })}
                  >
                    Înregistrează recepția și etichetele →
                  </a>
                  <button
                    type="button"
                    onClick={() => onChange({ ...search, tab: "stock" })}
                    className="rounded-lg border border-slate-600 px-3 py-2 text-slate-200"
                  >
                    Vezi stocul produsului
                  </button>
                </div>
              )}
            </section>
            {selected && canResearch && (
              <SupplierResearch
                key={selected.id}
                productId={selected.id}
                onConfigure={() => {
                  setShowConnection(true);
                  connection.current?.scrollIntoView({ block: "nearest" });
                }}
              />
            )}
            {canResearch && (
              <details
                ref={connection}
                className="rounded-xl border border-slate-700 p-4"
                open={showConnection}
                onToggle={(event) => setShowConnection(event.currentTarget.open)}
              >
                <summary className="cursor-pointer font-semibold text-white">
                  Conexiune și buget pentru căutarea furnizorilor
                </summary>
                <div className="mt-4">
                  {showConnection && <GrowthSettings section="supplier_research" embedded />}
                </div>
              </details>
            )}
          </div>
        )}
      </details>
      <SupplyDirectory kind="freight" />
    </div>
  );
}
