import { useContext, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Search, Tag } from "lucide-react";
import { toast } from "sonner";
import { AdminAccessContext } from "@/admin/access-context";
import { refreshCatalogWorkflows } from "@/admin/catalog-sync";
import { getPromotionsAdmin, saveProductPrice } from "@/lib/promotions.functions";

import { magicBundlePrice } from "@/lib/magic-cart";
const field =
  "mt-1 min-h-10 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 text-sm text-white";
const button =
  "min-h-10 rounded-lg bg-cyan-200 px-4 text-sm font-semibold text-slate-950 disabled:opacity-50";
const money = new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" });
const amount = (bani: number) => money.format(bani / 100);
type Price = {
  id: string;
  name: string;
  sku: string;
  price: number;
  reference: number | null;
  evidence: string;
};

function PriceEditor({ row, onSaved }: { row: Price; onSaved: () => Promise<unknown> }) {
  const save = useServerFn(saveProductPrice);
  const [price, setPrice] = useState(String(row.price / 100));
  const [reference, setReference] = useState(
    row.reference === null ? "" : String(row.reference / 100),
  );
  const change = Math.round((Number(reference) - Number(price)) * 100);
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      await onSaved();
      toast.success("Prețul produsului a fost salvat.");
    },
    onError: (error) => toast.error(error.message),
  });
  function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    mutation.mutate({
      data: {
        id: row.id,
        previousPriceBani: row.price,
        price: Number(price),
        referencePrice: reference ? Number(reference) : null,
        evidence: String(form.get("evidence") ?? ""),
        confirmed: form.get("confirmed") === "on",
      },
    });
  }
  return (
    <form onSubmit={update} className="space-y-3 border-t border-slate-700 p-3 sm:p-4">
      <div className="grid grid-cols-2 gap-3">
        <label className="min-w-0 text-sm">
          Preț curent (lei)
          <input
            type="number"
            min="0.01"
            max="100000"
            step="0.01"
            required
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            className={field}
          />
        </label>
        <label className="min-w-0 text-sm">
          Preț anterior (lei)
          <input
            type="number"
            min="0.01"
            max="100000"
            step="0.01"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            className={field}
          />
        </label>
      </div>
      {reference && (
        <>
          <p className="text-xs text-slate-400">
            Folosește prețul minim documentat din ultimele 30 de zile.
          </p>
          <label className="block text-sm">
            Document / perioadă / dovadă
            <textarea
              name="evidence"
              minLength={20}
              maxLength={1500}
              required
              defaultValue={row.evidence}
              className={`${field} min-h-16 py-2`}
            />
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input className="mt-1" name="confirmed" type="checkbox" required /> Am verificat prețul
            minim anterior și păstrez documentele justificative.
          </label>
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          className={`text-xs ${reference && change <= 0 ? "text-rose-200" : "text-slate-400"}`}
          aria-live="polite"
        >
          {reference
            ? change > 0
              ? `Economie la o cutiuță · ${amount(change)}`
              : "Prețul anterior trebuie să fie mai mare decât prețul curent."
            : "În catalog se va afișa doar prețul curent."}
        </p>
        <button
          disabled={mutation.isPending || (Boolean(reference) && change <= 0)}
          className={button}
        >
          {mutation.isPending ? "Se salvează…" : "Salvează prețul"}
        </button>
      </div>
    </form>
  );
}

export default function Promotions() {
  const load = useServerFn(getPromotionsAdmin);

  const client = useQueryClient();
  const canEdit = useContext(AdminAccessContext).includes("promotions.write");
  const [search, setSearch] = useState("");
  const [onlyReduced, setOnlyReduced] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const query = useQuery({ queryKey: ["admin", "promotions"], queryFn: () => load() });
  const refresh = async () => {
    await Promise.all([query.refetch(), refreshCatalogWorkflows(client)]);
  };
  const prices = (query.data?.prices ?? []).map((row): Price => ({
    id: String(row.id),
    name: String(row.name),
    sku: String(row.sku),
    price: Number(row.price_bani),
    reference: row.compare_at_bani === null ? null : Number(row.compare_at_bani),
    evidence: String(row.evidence ?? ""),
  }));
  const reduced = (row: Price) => row.reference !== null && row.reference > row.price;
  const clean = (text: string) =>
    text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("ro-RO").trim();
  const key = clean(search);
  const matches = prices.filter(
    (row) => (!onlyReduced || reduced(row)) && clean(`${row.name} ${row.sku}`).includes(key),
  );
  return (
    <div className="space-y-5 text-slate-200">
      <header className="rounded-2xl border border-white/10 bg-gradient-to-br from-slate-800 to-slate-900 p-4 sm:p-6">
        <h1 className="flex items-center gap-2 text-xl font-semibold text-white sm:text-2xl">
          <Tag size={21} className="text-cyan-200" aria-hidden /> Promoții și prețuri
        </h1>
        <p className="mt-1 text-sm text-slate-300">
          Reduceri automate pentru același model. Cutiuțele personalizate sunt excluse.
        </p>
      </header>
      {query.isPending && <p role="status">Se încarcă promoțiile…</p>}
      {query.isError && (
        <p role="alert" className="text-rose-200">
          Promoțiile nu pot fi încărcate.{" "}
          <button onClick={() => void query.refetch()} className="underline">
            Reîncearcă
          </button>
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2" aria-label="Pachete în coș">
        {([2, 3] as const).map((q) => (
          <article
            key={q}
            className={
              q === 2
                ? "rounded-2xl border border-cyan-300/25 bg-cyan-400/5 p-4 text-cyan-200"
                : "rounded-2xl border border-violet-300/25 bg-violet-400/5 p-4 text-violet-200"
            }
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-white">{q === 2 ? "Magic Duo" : "Magic Trio"}</h2>
              <strong className="text-2xl tabular-nums">
                −{magicBundlePrice(100, q).percent}%
              </strong>
            </div>
            <p className="mt-1 text-sm text-slate-300">
              {q === 2 ? "2 cutiuțe identice" : "3 sau mai multe cutiuțe identice"} · reducere pe
              bucată
            </p>
          </article>
        ))}
      </div>
      {query.data && (
        <section aria-labelledby="promo-products" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="promo-products" className="font-semibold text-white">
              Prețuri pe produse{" "}
              <span className="text-xs font-normal text-slate-400">
                · {matches.length} din {prices.length}
              </span>
            </h2>
            <label className="relative max-w-full sm:w-64">
              <span className="sr-only">Caută după produs sau SKU</span>
              <Search className="absolute bottom-3 left-3 text-slate-400" size={15} aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Produs sau SKU"
                className={`${field} pl-9`}
              />
            </label>
            <label className="flex min-h-9 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={onlyReduced}
                onChange={(event) => setOnlyReduced(event.target.checked)}
              />{" "}
              Doar cu preț individual redus
            </label>
          </div>
          {!matches.length && (
            <p className="rounded-xl border border-slate-700 p-4 text-sm text-slate-400">
              Niciun produs nu corespunde filtrelor.
            </p>
          )}
          <div className="space-y-2">
            {matches.map((row) => {
              const open = expanded === row.id;
              const summary = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-white">{row.name}</span>
                    <span className="block text-xs text-slate-400">{row.sku}</span>
                    <span className="mt-1 block text-xs font-normal tabular-nums text-slate-300">
                      Duo (2 buc.) · {amount(magicBundlePrice(row.price, 2).unitBani * 2)}{" "}
                      <span className="hidden sm:inline"> / </span>
                      <span className="block sm:inline">
                        Trio (3 buc.) · {amount(magicBundlePrice(row.price, 3).unitBani * 3)}
                      </span>
                    </span>
                  </span>
                  <span className="text-right text-sm tabular-nums text-cyan-100">
                    {amount(row.price)}
                    {reduced(row) && (
                      <s className="block text-xs text-slate-400">{amount(row.reference!)}</s>
                    )}
                  </span>
                </>
              );
              return (
                <article
                  key={row.id}
                  className="rounded-xl border border-slate-700 bg-slate-900/60"
                >
                  <h3>
                    {canEdit ? (
                      <button
                        type="button"
                        className="flex min-h-16 w-full items-center gap-3 px-3 py-2 text-left hover:bg-white/5 sm:px-4"
                        aria-controls={`promo-${row.id}`}
                        aria-expanded={open}
                        onClick={() => setExpanded(open ? null : row.id)}
                      >
                        {summary}
                        <ChevronDown
                          size={16}
                          aria-hidden
                          className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
                        />
                      </button>
                    ) : (
                      <span className="flex min-h-16 items-center gap-3 p-3">{summary}</span>
                    )}
                  </h3>
                  {canEdit && (
                    <div id={`promo-${row.id}`} hidden={!open}>
                      {open && (
                        <PriceEditor
                          key={`${row.price}:${row.reference}:${row.evidence}`}
                          row={row}
                          onSaved={refresh}
                        />
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
