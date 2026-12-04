import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { seoHead } from "@/lib/seo-head";
import { useShop } from "@/store/shop";
import { type WorkshopBody, type WorkshopCatalog, workshopTotal } from "@/lib/workshop";
import Preview from "@/components/workshop/Preview";
import PhotoEditor from "@/components/workshop/PhotoEditor";
import "@/components/workshop/workshop.css";

export const Route = createFileRoute("/personalizeaza")({
  validateSearch: (raw: Record<string, unknown>): { model?: string } =>
    typeof raw.model === "string" ? { model: raw.model } : {},
  component: WorkshopPage,
  head: () =>
    seoHead({
      title: "Atelier de cutiuțe muzicale personalizate | Cutiuța Magică",
      description:
        "Alege corpul, ascultă melodia și încadrează fotografia pe capacul unei cutiuțe muzicale personalizate în atelierul 3D Cutiuța Magică.",
      path: "/personalizeaza",
      image: "/produse/kitten/card.webp",
      imageAlt: "Cutiuța muzicală cu Pisicuță și Lună",
      robots: "noindex, nofollow",
    }),
});
const money = (bani: number) =>
  new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" }).format(bani / 100);
function WorkshopPage() {
  const { model } = Route.useSearch(),
    { products } = useShop();
  const query = useQuery({
    queryKey: ["workshop-catalog"],
    queryFn: async () => {
      const r = await fetch("/api/v1/workshop");
      if (!r.ok) throw Error();
      return ((await r.json()) as { data: WorkshopCatalog }).data;
    },
  });
  const [selected, select] = useState<string | undefined>();
  useEffect(() => select(model), [model]);
  const data = query.data,
    body =
      data?.bodies.find((b) => b.slug === (selected ?? model)) ??
      data?.bodies.find((b) => b.slug === "kitten") ??
      data?.bodies[0];
  return (
    <main className="workshop">
      <header>
        <Link to="/produse">Colecția de cutiuțe</Link>
        <h1>
          Atelierul de <em>personalizare</em>
        </h1>
        <p>Alege lemnul, ascultă mecanismul și așază pe capac o fotografie dragă.</p>
      </header>
      {query.isLoading ? (
        <p role="status">Se deschide atelierul…</p>
      ) : data && body ? (
        <Editor
          key={body.slug}
          body={body}
          data={data}
          select={select}
          photo={
            products.find((p) => p.id === body.slug)?.image ?? "/brand/music-box-universal.webp"
          }
        />
      ) : (
        <p role="status">
          Catalogul atelierului este momentan indisponibil.{" "}
          <button onClick={() => void query.refetch()}>Reîncearcă</button>
        </p>
      )}
    </main>
  );
}
function Editor({
  body,
  data,
  select,
  photo,
}: {
  body: WorkshopBody;
  data: WorkshopCatalog;
  select: (slug: string) => void;
  photo: string;
}) {
  const options = data.mechanisms.filter((m) => m.body === body.slug && m.verified);
  const [melody, setMelody] = useState(
    options.find((m) => m.slug === body.slug)?.slug ?? options[0]?.slug ?? "",
  );
  const [inside, setInside] = useState<string | null>(null),
    [outside, setOutside] = useState<string | null>(null),
    [extraIds, setExtras] = useState<string[]>([]),
    [playing, setPlaying] = useState(false),
    [compact, setCompact] = useState(false);
  const hasExterior = extraIds.includes("studio-exterior"),
    p = body.profile;
  const selected = options.find((m) => m.slug === melody);
  const audio = useQuery({
    queryKey: ["workshop-audio", melody],
    enabled: !!melody,
    queryFn: async () => {
      const r = await fetch(
        "/api/v1/catalog/products/" + encodeURIComponent(melody) + "/experience",
      );
      if (!r.ok) throw Error();
      return ((await r.json()) as { data: { audio: { url: string } | null } }).data.audio;
    },
  });
  const player = useRef<HTMLAudioElement>(null);
  return (
    <div className="work-grid">
      <div className="work-left">
        <button
          className="work-mobile"
          aria-expanded={!compact}
          onClick={() => setCompact(!compact)}
        >
          {compact ? "Extinde previzualizarea" : "Restrânge previzualizarea"}
        </button>
        <div className={compact ? "work-collapsed" : ""}>
          <Preview
            body={body}
            photo={photo}
            inside={inside}
            outside={hasExterior ? outside : null}
            playing={playing}
          />
        </div>
        <div className="work-caption">
          <strong>{body.name}</strong>
          <span>{p.finish}</span>
        </div>
      </div>
      <div className="work-controls">
        <section>
          <h2>Corpul cutiuței</h2>
          <label>
            Model și finisaj
            <select value={body.slug} onChange={(e) => select(e.target.value)}>
              {data.bodies.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name} · {b.profile.finish}
                </option>
              ))}
            </select>
          </label>
        </section>
        <section>
          <h2>Melodia</h2>
          {options.length ? (
            <>
              <label>
                Mecanism compatibil
                <select
                  value={melody}
                  onChange={(e) => {
                    player.current?.pause();
                    setPlaying(false);
                    setMelody(e.target.value);
                  }}
                >
                  {options.map((m) => (
                    <option value={m.slug} key={m.slug}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </label>
              {audio.data?.url ? (
                <audio
                  key={melody}
                  ref={player}
                  aria-label={"Ascultă " + selected?.title}
                  controls
                  preload="none"
                  src={audio.data.url}
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  onEnded={() => setPlaying(false)}
                />
              ) : (
                <small>{audio.isLoading ? "Se verifică audiția…" : "Audiție indisponibilă."}</small>
              )}
            </>
          ) : (
            <p>Atelierul verifică mecanismele alternative pentru acest corp.</p>
          )}
        </section>
        <section>
          <h2>Imaginea interioară</h2>
          <PhotoEditor
            label="Fotografia de pe interior"
            width={p.innerWidth}
            height={p.innerDepth}
            onChange={setInside}
          />
        </section>
        <section>
          <h2>Detalii de atelier</h2>
          {data.extras.map((e) => (
            <label className="work-extra" key={e.id}>
              <input
                type="checkbox"
                checked={extraIds.includes(e.id)}
                onChange={(event) =>
                  setExtras(
                    event.target.checked ? [...extraIds, e.id] : extraIds.filter((x) => x !== e.id),
                  )
                }
              />
              <span>
                <strong>{e.name}</strong>
                <small>{e.description}</small>
              </span>
              <b>+{money(e.price)}</b>
            </label>
          ))}
          {hasExterior && (
            <PhotoEditor
              label="Fotografia de pe exterior"
              width={p.outerWidth}
              height={p.outerDepth}
              onChange={setOutside}
            />
          )}
        </section>
        <section className="work-total">
          <h2>Configurația ta</h2>
          <p>
            {p.finish} · {selected?.title ?? "Mecanism în verificare"}
          </p>
          <p>Interior · {inside ? "fotografie proprie" : "model de catalog"}</p>
          {hasExterior && <p>Exterior · {outside ? "fotografie proprie" : "fotografie de ales"}</p>}
          <div>
            <span>Cutiuță personalizată</span>
            <strong>{money(data.base)}</strong>
          </div>
          {data.extras
            .filter((e) => extraIds.includes(e.id))
            .map((e) => (
              <div key={e.id}>
                <span>{e.name}</span>
                <strong>{money(e.price)}</strong>
              </div>
            ))}
          <div className="work-price">
            <span>Total estimat</span>
            <strong>{money(workshopTotal(data.base, data.extras, extraIds))}</strong>
          </div>
          <small>
            Previzualizare de atelier. Comenzile personalizate se deschid după verificarea
            componentelor și a profilului de imprimare.
          </small>
        </section>
      </div>
    </div>
  );
}
