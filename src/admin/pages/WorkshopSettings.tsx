import { useQuery, useQueryClient } from "@tanstack/react-query";
import { WorkshopMaterials, type StockMaterial, type Recipe } from "./WorkshopMaterials";
import type { PrintProfile } from "@/lib/workshop-print";
import { useState } from "react";
import { WorkshopCollections, type DesignRow, type EditionRow } from "./WorkshopCollections";
import type { WorkshopCatalog } from "@/lib/workshop";
import { workshopRequest } from "../workshop-request";
type Service = {
  id: string;
  name: string;
  description: string;
  status: string;
  price: number;
  metadata_json: string;
};
type Guide = { title: string; story: string; use: string; care: string; safety: string };
type Settings = {
  recent: {
    id: string;
    created_at: string;
    total_bani: number;
    finish: string;
    melody: string;
    ordered: number;
  }[];
  counts: { configurations: number; orders: number; drafts: number };
  returnPolicy?: { version: string; status: string; text: string };
  collections: { slug: string; title: string }[];
  designs: DesignRow[];
  editions: EditionRow[];
  materials: StockMaterial[];
  recipes: Recipe[];
  printProfiles: PrintProfile[];
  services: Service[];
  guides: { slug: string; version: number; content_json: string }[];
  retention: { draft_days: number; photo_days: number };
};
const inputClass = "block w-full rounded bg-slate-800 p-2";
export function WorkshopSettings() {
  const catalog = useQuery({
    queryKey: ["admin", "workshop"],
    queryFn: async () => {
      const r = await fetch("/api/v1/admin/workshop");
      if (!r.ok) throw Error();
      return ((await r.json()) as { data: WorkshopCatalog }).data;
    },
  });
  const settings = useQuery({
    queryKey: ["studio-settings"],
    queryFn: () => workshopRequest<Settings>("settings"),
  });
  const [message, setMessage] = useState(""),
    [selectedSlug, setSlug] = useState("kitten"),
    cache = useQueryClient();
  async function save(d: unknown) {
    try {
      await workshopRequest("settings", d);
      await Promise.all(
        [["studio-settings"], ["admin", "workshop"], ["workshop-catalog"]].map((queryKey) =>
          cache.invalidateQueries({ queryKey }),
        ),
      );
      setMessage("Modificări salvate.");
    } catch (e) {
      setMessage(String(e));
    }
  }
  const data = settings.data,
    body = catalog.data?.bodies.find((b) => b.slug === selectedSlug) ?? catalog.data?.bodies[0],
    slug = body?.slug ?? "",
    guide = data?.guides.find((g) => g.slug === slug);
  if (settings.isError || catalog.isError)
    return (
      <p role="alert">
        Datele atelierului nu au putut fi încărcate.{" "}
        <button
          onClick={() => {
            void settings.refetch();
            void catalog.refetch();
          }}
        >
          Reîncearcă
        </button>
      </p>
    );
  if (!data || !catalog.data) return <p role="status">Se încarcă atelierul…</p>;

  return (
    <section className="space-y-4 rounded-2xl border border-white/15 bg-slate-900 p-5">
      <h2 className="text-xl">Activitatea atelierului</h2>
      <dl className="grid gap-3 sm:grid-cols-3">
        {(
          [
            ["Configurații confirmate", data.counts.configurations],
            ["Comenzi cu personalizare", data.counts.orders],
            ["Ciorne în perioada de păstrare", data.counts.drafts],
          ] as const
        ).map(([label, count]) => (
          <div className="rounded border border-white/15 p-3" key={label}>
            <dt>{label}</dt>
            <dd className="text-2xl">{count}</dd>
          </div>
        ))}
      </dl>
      <details className="rounded border p-3">
        <summary>Ultimele 20 de configurații confirmate</summary>
        {data.recent.length ? (
          <ul className="divide-y divide-white/15">
            {data.recent.map((config) => (
              <li key={config.id} className="py-2">
                <strong>
                  {config.finish} · {config.melody}
                </strong>{" "}
                ·{" "}
                {(config.total_bani / 100).toLocaleString("ro-RO", {
                  style: "currency",
                  currency: "RON",
                })}
                <small className="block">
                  {config.created_at} UTC · {config.ordered ? "Inclusă în comandă" : "Fără comandă"}
                </small>
              </li>
            ))}
          </ul>
        ) : (
          <p>Încă nu există configurații confirmate.</p>
        )}
      </details>
      <WorkshopCollections
        collections={data.collections}
        designs={data.designs}
        editions={data.editions}
        bodies={catalog.data?.bodies ?? []}
        save={save}
      />
      <h2 className="text-xl">Conținut, servicii și compatibilități</h2>
      {body ? (
        <>
          <label>
            Corp pentru ghid și compatibilități
            <select className={inputClass} value={slug} onChange={(e) => setSlug(e.target.value)}>
              {catalog.data?.bodies.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>Mecanisme verificate pentru acest corp</legend>
            {catalog.data?.mechanisms
              .filter((m) => m.body === slug)
              .map((m) => (
                <label key={m.slug} className="block">
                  <input
                    type="checkbox"
                    checked={!!m.verified}
                    onChange={(e) =>
                      void save({
                        action: "compatibility",
                        body: slug,
                        mechanism: m.slug,
                        verified: e.target.checked,
                      })
                    }
                  />{" "}
                  {m.title}
                </label>
              ))}
          </fieldset>
          <GuideEditor
            key={slug + guide?.version}
            initial={guide ? JSON.parse(guide.content_json) : undefined}
            save={(content) =>
              save({ action: "guide", body: slug, version: guide?.version ?? 0, content })
            }
          />
        </>
      ) : (
        <p>Adaugă un profil tehnic pentru a configura ghidul și mecanismele.</p>
      )}
      {data.returnPolicy && (
        <details className="rounded border p-3">
          <summary>Retur comercial · validare administrator</summary>
          <p>{data.returnPolicy.text}</p>
          {data.returnPolicy.status === "draft" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save({
                  action: "approveReturns",
                  version: data.returnPolicy!.version,
                  confirmed: true,
                });
              }}
            >
              <label>
                <input type="checkbox" required /> Am verificat textul pentru publicare în politica
                de retur, termeni și informațiile precontractuale.
              </label>
              <button className="rounded border p-2">
                Aprobă și activează beneficiul de retur
              </button>
            </form>
          ) : (
            <p>
              Versiune {data.returnPolicy.version} · {data.returnPolicy.status}
            </p>
          )}
        </details>
      )}
      <WorkshopMaterials
        materials={data.materials}
        recipes={data.recipes}
        profiles={data.printProfiles}
        subjects={[
          ...(catalog.data?.bodies ?? []).map((b) => ({ id: "body:" + b.slug, name: b.name })),
          ...data.services,
          ...(catalog.data?.bodies ?? []).flatMap((b) => [
            { id: "extra:extra-body:" + b.slug, name: "Corp separat · " + b.name },
            { id: "extra:extra-mechanism:" + b.slug, name: "Mecanism separat · " + b.name },
          ]),
        ]}
        save={save}
      />
      <h3>Extra Magie și servicii de atelier</h3>
      <p className="text-sm text-slate-400">
        Componentele separate folosesc stocul din „Materiale și consum pe exemplar”. Nu copia stocul
        cutiuțelor complete.
      </p>
      {data.services.map((s) => (
        <ServiceEditor key={s.id + JSON.stringify(s)} service={s} save={save} />
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void save({
            action: "retention",
            draft: Number(f.get("draft")),
            photo: Number(f.get("photo")),
          });
        }}
      >
        <h3>Retenție fotografii</h3>
        <label>
          Configurații fără comandă (zile)
          <input
            className={inputClass}
            name="draft"
            type="number"
            min={1}
            max={90}
            required
            defaultValue={data.retention.draft_days}
          />
        </label>
        <label>
          După închiderea comenzii (zile)
          <input
            className={inputClass}
            name="photo"
            type="number"
            min={7}
            max={365}
            required
            defaultValue={data.retention.photo_days}
          />
        </label>
        <button className="mt-2 rounded border p-2">Salvează retenția</button>
      </form>
      <p role="status">{message}</p>
    </section>
  );
}
function ServiceEditor({
  service: s,
  save,
}: {
  service: Service;
  save: (v: unknown) => Promise<void>;
}) {
  const meta = JSON.parse(s.metadata_json);
  return (
    <details className="rounded border p-3">
      <summary>
        {s.name} · {(s.price / 100).toFixed(2)} lei ·{" "}
        {s.status === "active" ? "Activ" : "În pregătire"}
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void save({
            action: "service",
            id: s.id,
            name: f.get("name"),
            description: f.get("description"),
            price: Math.round(Number(f.get("price")) * 100),
            instruction: f.get("instruction"),
            active: f.has("active"),
            safetyVerified: f.has("safe"),
            bodies: String(f.get("bodies") ?? "")
              .split(",")
              .map((x) => x.trim())
              .filter(Boolean),
          });
        }}
      >
        <label>
          Denumire
          <input className={inputClass} name="name" required defaultValue={s.name} />
        </label>
        <label>
          Descriere
          <textarea
            className={inputClass}
            name="description"
            required
            defaultValue={s.description}
          />
        </label>
        <label>
          Preț în lei
          <input
            className={inputClass}
            type="number"
            name="price"
            step=".01"
            min={0}
            defaultValue={s.price / 100}
          />
        </label>
        <label>
          Corpuri compatibile (sluguri separate prin virgulă, gol pentru toate)
          <input
            className={inputClass}
            name="bodies"
            defaultValue={(meta.bodies ?? []).join(", ")}
          />
        </label>
        <label>
          Instrucțiuni interne
          <textarea
            className={inputClass}
            name="instruction"
            defaultValue={meta.instruction ?? ""}
          />
        </label>
        {s.id === "studio-fragrance" && (
          <label className="block">
            <input type="checkbox" name="safe" defaultChecked={!!meta.safetyVerified} /> Fișa de
            siguranță și suportul separat sunt verificate
          </label>
        )}
        <label className="block">
          <input name="active" type="checkbox" defaultChecked={s.status === "active"} /> Disponibil
          comercial
        </label>
        <button className="rounded border p-2">Salvează serviciul</button>
      </form>
    </details>
  );
}
function GuideEditor({ initial, save }: { initial?: Guide; save: (g: Guide) => Promise<void> }) {
  const [g, set] = useState<Guide>(
    initial ?? { title: "", story: "", use: "", care: "", safety: "" },
  );
  const labels = {
    title: "Titlu",
    story: "Poveste",
    use: "Utilizare",
    care: "Întreținere",
    safety: "Informații de siguranță",
  };
  return (
    <details className="rounded border p-3">
      <summary>Magic Guide · conținut versionat</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save(g);
        }}
      >
        {(Object.keys(labels) as (keyof Guide)[]).map((k) => (
          <label key={k}>
            {labels[k]}
            <textarea
              className={inputClass}
              required={k !== "safety"}
              value={g[k]}
              onChange={(e) => set({ ...g, [k]: e.target.value })}
            />
          </label>
        ))}
        <p>
          {
            "Variabile: {{product_name}}, {{melody_name}}, {{body_color}}, {{magic_id}}, {{website_url}}."
          }
        </p>
        <article className="my-3 rounded bg-amber-50 p-4 text-slate-900">
          <strong>{g.title}</strong>
          <p>{g.story}</p>
          <p>{g.use}</p>
          <p>{g.care}</p>
          <p>{g.safety}</p>
        </article>
        <button className="rounded border p-2">Salvează versiunea ghidului</button>
      </form>
    </details>
  );
}
