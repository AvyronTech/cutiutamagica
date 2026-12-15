import { useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { WorkshopBody } from "@/lib/workshop";
export type DesignRow = {
  id: string;
  collection_slug: string;
  name: string;
  media_id: string | null;
  built_in: string | null;
  tier: string;
  rights_note: string;
  state: string;
  body_slugs: string;
};
export type EditionRow = {
  id: string;
  name: string;
  story: string;
  body: string;
  design_id: string;
  maximum: number;
  active: number;
  starts: string;
  ends: string;
  assigned: number;
};
const field = "block w-full rounded bg-slate-800 p-2";
export function WorkshopCollections({
  collections,
  designs,
  editions,
  bodies,
  save,
}: {
  collections: { slug: string; title: string }[];
  designs: DesignRow[];
  editions: EditionRow[];
  bodies: WorkshopBody[];
  save: (v: unknown) => Promise<void>;
}) {
  const [id, select] = useState(""),
    [edition, selectEd] = useState(""),
    [editing, setEditing] = useState(false);
  const rail = useRef<HTMLUListElement>(null);
  const railId = useId();
  function scrollRail(direction: number) {
    const node = rail.current;
    if (!node) return;
    node.scrollBy({
      left: direction * Math.floor(node.clientWidth * 0.8),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
  const d = designs.find((d) => d.id === id),
    e = editions.find((e) => e.id === edition);
  return (
    <>
      <section className="min-w-0 space-y-3 rounded-xl border border-slate-700/80 bg-[#101a2b] p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Imaginile Atelierului</h3>
          <div className="flex gap-1">
            <button
              type="button"
              aria-controls={railId}
              aria-label="Imaginile anterioare"
              onClick={() => scrollRail(-1)}
              className="grid size-9 place-items-center rounded-lg border border-slate-600"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              aria-controls={railId}
              aria-label="Următoarele imagini"
              onClick={() => scrollRail(1)}
              className="grid size-9 place-items-center rounded-lg border border-slate-600"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
        <ul
          id={railId}
          ref={rail}
          aria-label="Galeria imaginilor atelierului"
          className="flex min-w-0 snap-x snap-mandatory flex-nowrap gap-2 overflow-x-auto pb-2"
        >
          {designs
            .filter((design) => design.state !== "archived" && (design.built_in || design.media_id))
            .map((design) => {
              const base = "/atelier/designs/cinema-v1";
              const key = encodeURIComponent(design.built_in ?? "");
              const media = design.media_id
                ? "/api/v1/admin/media/" + encodeURIComponent(design.media_id) + "/content"
                : null;
              const original =
                key === "catalog-kitten"
                  ? "/atelier/kitten-1.jpg"
                  : key === "catalog-sunshine"
                    ? "/atelier/sunshine-1.jpg"
                    : null;
              const thumbnail = media ?? original ?? base + "/" + key + "-thumb.webp";
              const fullImage = media ?? original ?? base + "/" + key + ".jpg";
              return (
                <li
                  key={design.id}
                  className="w-36 shrink-0 snap-start space-y-1 rounded-lg border border-white/10 p-2 sm:w-40"
                >
                  <button
                    type="button"
                    className="block w-full text-left text-xs font-medium text-slate-100 aria-pressed:text-amber-200"
                    aria-pressed={id === design.id}
                    onClick={() => {
                      select(design.id);
                      setEditing(true);
                    }}
                  >
                    <img
                      className="mb-1.5 aspect-[4/3] w-full rounded-md object-cover"
                      src={thumbnail}
                      width="200"
                      height="150"
                      loading="lazy"
                      decoding="async"
                      alt=""
                    />
                    {design.name}
                  </button>
                  <div className="flex flex-wrap gap-x-2 gap-y-1 text-[11px] text-slate-300 underline">
                    {!original && !media && (
                      <a
                        href={base + "/original/" + key + ".png"}
                        download
                        aria-label={"Descarcă originalul PNG pentru " + design.name}
                      >
                        Original PNG
                      </a>
                    )}
                    <a
                      href={fullImage}
                      download
                      aria-label={
                        (media
                          ? "Descarcă materialul Media pentru "
                          : original
                            ? "Descarcă imaginea de pe capac pentru "
                            : "Descarcă imaginea de tipar pentru ") + design.name
                      }
                    >
                      {media ? "Descarcă sursa" : original ? "Original JPEG" : "JPEG de tipar"}
                    </a>
                  </div>
                </li>
              );
            })}
        </ul>
        <details className="rounded-lg border border-white/10 p-2.5">
          <summary>Adaugă sau redenumește o colecție</summary>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const f = new FormData(event.currentTarget);
              void save({ action: "collection", slug: f.get("slug"), title: f.get("title") });
            }}
          >
            <label>
              Cod colecție
              <input
                className={field}
                name="slug"
                required
                pattern="[a-z0-9-]{1,40}"
                list="workshop-collection-slugs"
              />
            </label>
            <datalist id="workshop-collection-slugs">
              {collections.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.title}
                </option>
              ))}
            </datalist>
            <label>
              Denumire
              <input className={field} name="title" minLength={2} maxLength={80} required />
            </label>
            <button>Salvează colecția</button>
          </form>
        </details>
        <details
          open={editing}
          onToggle={(event) => setEditing(event.currentTarget.open)}
          className="space-y-2 rounded-lg border border-white/10 p-2.5"
        >
          <summary className="cursor-pointer text-sm">
            Editează un design sau adaugă unul nou
          </summary>
          <label>
            Design
            <select className={field} value={id} onChange={(v) => select(v.target.value)}>
              <option value="">Design nou</option>
              {designs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <form
            key={id + JSON.stringify(d)}
            onSubmit={(event) => {
              event.preventDefault();
              const f = new FormData(event.currentTarget);
              void save({
                action: "design",
                id: d?.id ?? crypto.randomUUID(),
                name: f.get("name"),
                collection: f.get("collection"),
                media: f.get("media") || null,
                tier: f.get("tier"),
                rights: f.get("rights"),
                state: f.get("state"),
                bodies: f.getAll("body"),
              });
            }}
          >
            <label>
              Denumire
              <input name="name" className={field} required defaultValue={d?.name} />
            </label>
            <label>
              Colecție
              <select name="collection" className={field} defaultValue={d?.collection_slug}>
                {collections.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {d?.built_in
                ? "Înlocuiește cu un material din Media"
                : "ID material autorizat din Media"}
              <input
                name="media"
                className={field}
                required={!d?.built_in}
                defaultValue={d?.media_id ?? ""}
              />
            </label>
            <label>
              Drepturi de utilizare
              <textarea name="rights" className={field} required defaultValue={d?.rights_note} />
            </label>
            <label>
              Tip
              <select name="tier" className={field} defaultValue={d?.tier}>
                <option value="standard">Standard</option>
                <option value="premium">Premium</option>
                <option value="limited">Ediție limitată</option>
              </select>
            </label>
            <label>
              Stare
              <select className={field} name="state" defaultValue={d?.state}>
                <option value="draft">Ciornă</option>
                <option value="active">Activ</option>
                <option value="archived">Arhivat</option>
              </select>
            </label>
            <fieldset>
              <legend>Corpuri compatibile</legend>
              {bodies.map((b) => (
                <label key={b.slug} className="block">
                  <input
                    name="body"
                    type="checkbox"
                    value={b.slug}
                    defaultChecked={d ? JSON.parse(d.body_slugs).includes(b.slug) : false}
                  />{" "}
                  {b.name}
                </label>
              ))}
            </fieldset>
            <button className="rounded border p-2">Salvează designul</button>
          </form>
        </details>
      </section>
      <details className="rounded border p-3">
        <summary>Ediții limitate</summary>
        <label>
          Ediție
          <select value={edition} className={field} onChange={(v) => selectEd(v.target.value)}>
            <option value="">Ediție nouă</option>
            {editions.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} · {e.assigned}/{e.maximum}
              </option>
            ))}
          </select>
        </label>
        <form
          key={edition + JSON.stringify(e)}
          onSubmit={(event) => {
            event.preventDefault();
            const f = new FormData(event.currentTarget);
            void save({
              action: "edition",
              id: e?.id ?? crypto.randomUUID(),
              name: f.get("name"),
              story: f.get("story"),
              body: f.get("body"),
              design: f.get("design"),
              maximum: Number(f.get("maximum")),
              starts: f.get("starts"),
              ends: f.get("ends"),
              active: f.has("active"),
            });
          }}
        >
          <label>
            Denumire
            <input name="name" className={field} required defaultValue={e?.name} />
          </label>
          <label>
            Poveste
            <textarea name="story" className={field} required defaultValue={e?.story} />
          </label>
          <label>
            Corp
            <select name="body" className={field} defaultValue={e?.body}>
              {bodies.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Design eligibil
            <select required name="design" className={field} defaultValue={e?.design_id ?? ""}>
              <option value="">Selectează un design marcat ca ediție limitată</option>
              {designs
                .filter((d) => d.tier === "limited")
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Tiraj
            <input
              className={field}
              name="maximum"
              type="number"
              min={1}
              required
              defaultValue={e?.maximum}
            />
          </label>
          <label>
            Din data de
            <input name="starts" className={field} type="date" required defaultValue={e?.starts} />
          </label>
          <label>
            Până la
            <input name="ends" className={field} type="date" required defaultValue={e?.ends} />
          </label>
          <label className="block">
            <input name="active" type="checkbox" defaultChecked={!!e?.active} /> Ediție activă
          </label>
          <button className="rounded border p-2">Salvează ediția</button>
        </form>
      </details>
    </>
  );
}
