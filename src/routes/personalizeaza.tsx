import { isEnglishStore, storeText } from "@/i18n/storefront";
import { trackGrowthEvent } from "@/lib/growth-events";
import { ReturnBenefit } from "@/components/workshop/ReturnBenefit";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { seoHead } from "@/lib/seo-head";
import { useShop } from "@/store/shop";
import { type WorkshopBody, type WorkshopCatalog, workshopTotal } from "@/lib/workshop";
import Preview from "@/components/workshop/Preview";
import { DesignPicker } from "@/components/workshop/DesignPicker";
import PhotoEditor from "@/components/workshop/PhotoEditor";
import "@/components/workshop/workshop.css";

export const Route = createFileRoute("/personalizeaza")({
  validateSearch: (raw: Record<string, unknown>): { model?: string } =>
    typeof raw.model === "string" ? { model: raw.model } : {},
  component: WorkshopPage,
  head: () =>
    seoHead({
      title: "Cutiuță muzicală personalizată cu fotografie și melodie la alegere | Cutiuța Magică",
      description:
        "Alege corpul, ascultă melodia și încadrează fotografia pe capacul unei cutiuțe muzicale personalizate în atelierul 3D Cutiuța Magică.",
      path: "/personalizeaza",
      image: "/partajare/personalizeaza.jpg",
      imageAlt: "Cutiuță muzicală personalizată în atelierul Cutiuța Magică",
    }),
});
const money = (bani: number) =>
  new Intl.NumberFormat(isEnglishStore() ? "en-GB" : "ro-RO", {
    style: "currency",
    currency: "RON",
  }).format(bani / 100);
type Draft = {
  body: string;
  version: number;
  melody: string;
  inside: string | null;
  outside: string | null;
  original: string | null;
  insideBrief: string;
  outsideBrief: string;
  insideDesign: string | null;
  outsideDesign: string | null;
  edition: string | null;
  extras: string[];
  revision: number;
};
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
  const [draft, setDraft] = useState<Draft | null>(null),
    [draftMessage, updateDraftMessage] = useState("");
  async function resume() {
    try {
      const r = await fetch("/api/v1/workshop/draft");
      const out = (await r.json()) as { data: Draft | null; error?: string };
      if (!r.ok) throw Error(out.error);
      if (!out.data) {
        updateDraftMessage("Contul nu are o ciornă salvată.");
        return;
      }
      const restored = out.data;
      const availableIds = new Set(query.data?.extras.map((extra) => extra.id));
      const availableExtras = restored.extras.filter((id) => availableIds.has(id));
      setDraft({ ...restored, extras: availableExtras });
      select(out.data.body);
      updateDraftMessage(
        availableExtras.length === restored.extras.length
          ? "Ciornă încărcată."
          : "Ciornă încărcată. Unele servicii nu mai sunt disponibile. Verifică noul total.",
      );
    } catch (e) {
      updateDraftMessage(e instanceof Error ? e.message : "Ciornă indisponibilă.");
    }
  }
  const [selected, select] = useState<string | undefined>();
  useEffect(() => select(model), [model]);
  const data = query.data,
    body =
      data?.bodies.find(
        (b) => ["kitten", "sunshine"].includes(b.slug) && b.slug === (selected ?? model),
      ) ??
      data?.bodies.find((b) => b.slug === "kitten") ??
      data?.bodies.find((b) => b.slug === "sunshine");
  return (
    <div className="workshop">
      <header className="work-intro">
        <Link to="/produse">{storeText("Colecția de cutiuțe")}</Link>
        <h1>
          {storeText("Cutiuța muzicală ")}
          <em>{storeText("personalizată")}</em>
        </h1>
        <p>
          {storeText(
            "Alege o cutiuță din lemn bej sau negru, ascultă melodiile și așază fotografia ta pe capac. Poți încerca și o imagine din colecția atelierului, apoi verifici cadoul în previzualizarea 3D.",
          )}
        </p>
        <button disabled={!query.data} onClick={() => void resume()}>
          {storeText("Reia ciorna din cont")}
        </button>{" "}
        <small role="status">{storeText(draftMessage)}</small>
      </header>
      {query.isLoading ? (
        <div className="work-loading" aria-busy="true">
          <p role="status">{storeText("Se deschide atelierul…")}</p>
        </div>
      ) : data && body ? (
        <Editor
          key={draft?.revision ?? model ?? "fresh"}
          initialMelody={model}
          draft={draft?.body === body.slug ? draft : null}
          body={body}
          data={data}
          select={select}
          photo={
            products.find((p) => p.id === body.slug)?.image ?? "/brand/music-box-universal.webp"
          }
        />
      ) : (
        <p role="status">
          {storeText("Catalogul atelierului este momentan indisponibil.")}{" "}
          <button onClick={() => void query.refetch()}>{storeText("Reîncearcă")}</button>
        </p>
      )}
      <details className="mt-6 border-t border-border pt-3">
        <summary className="cursor-pointer font-display text-lg">
          {storeText("Cum aleg fotografia pentru capac?")}
        </summary>
        <p className="mt-2 max-w-prose">
          {storeText(
            "Alege o fotografie în care chipurile sunt aproape de mijloc. O poți roti, mări și deplasa până când încap toate detaliile dragi. Înainte de a adăuga cutiuța în coș, deschide capacul în previzualizare și ascultă melodia aleasă.",
          )}
        </p>
        <p className="mt-2 max-w-prose">
          {storeText("Dacă pregătești un cadou pentru o anumită zi, consultă")}{" "}
          <Link className="underline" to="/livrare">
            {storeText("opțiunile de livrare")}
          </Link>
          .
        </p>
      </details>
    </div>
  );
}
function Editor({
  body,
  data,
  select,
  photo,
  initialMelody,
  draft,
}: {
  initialMelody?: string;
  draft: Draft | null;
  body: WorkshopBody;
  data: WorkshopCatalog;
  select: (slug: string) => void;
  photo: string;
}) {
  const { addWorkshop } = useShop();
  const [original, setOriginal] = useState<ImageBitmap | null>(null),
    [brief, setBrief] = useState(draft?.insideBrief ?? ""),
    [outerBrief, setOuterBrief] = useState(draft?.outsideBrief ?? ""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false),
    [inCart, setInCart] = useState(false);
  const extras = data.extras.filter(
    (e) => !e.bodies || !JSON.parse(e.bodies).length || JSON.parse(e.bodies).includes(body.slug),
  );
  const options = data.mechanisms.filter((m) => m.body === body.slug && m.verified);
  const [melody, setMelody] = useState(
    options.find((m) => m.slug === draft?.melody)?.slug ??
      options.find((m) => m.slug === initialMelody && m.available)?.slug ??
      options.find((m) => m.slug === body.slug)?.slug ??
      options[0]?.slug ??
      "",
  );
  const [insideDesign, setInsideDesign] = useState(draft?.insideDesign ?? ""),
    [outsideDesign, setOutsideDesign] = useState(draft?.outsideDesign ?? ""),
    [innerArt, setInnerArt] = useState<string | null>(null),
    [outerArt, setOuterArt] = useState<string | null>(null),
    [edition, setEdition] = useState(draft?.edition ?? "");
  const designs = data.designs.filter((d) =>
    (JSON.parse(d.body_slugs) as string[]).includes(body.slug),
  );
  const [insidePhoto, setInside] = useState<string | null>(null),
    [outsidePhoto, setOutside] = useState<string | null>(null),
    [extraIds, setExtras] = useState<string[]>(() =>
      (draft?.extras ?? []).filter((id) => extras.some((e) => e.id === id)),
    ),
    [playing, setPlaying] = useState(false),
    [compact, setCompact] = useState(false);
  const [savedOriginal, keepOriginal] = useState(draft?.original ?? null);
  const [savedInner, keepInner] = useState(draft?.inside ?? null),
    [savedOuter, keepOuter] = useState(draft?.outside ?? null),
    [revision, setRevision] = useState(draft?.revision ?? 0);
  const own = (id: string) => "/api/v1/workshop/images/" + id;
  const inside = insideDesign ? innerArt : (insidePhoto ?? (savedInner ? own(savedInner) : null)),
    outside = outsideDesign ? outerArt : (outsidePhoto ?? (savedOuter ? own(savedOuter) : null));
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
  async function submit(saveDraft = false) {
    setBusy(true);
    setStatus("");
    setInCart(false);
    try {
      const upload = async (blob: Blob) => {
        const r = await fetch("/api/v1/workshop/images", {
          method: "POST",
          headers: { "content-type": "image/png" },
          body: blob,
        });
        const out = (await r.json()) as { data: { id: string }; error?: string };
        if (!r.ok) throw Error(out.error);
        return out.data.id;
      };
      const read = async (url: string | null) =>
        url?.startsWith("/api/v1/workshop/images/")
          ? url.split("/").pop()!
          : url
            ? await upload(await (await fetch(url)).blob())
            : null;
      let originalId: string | null = savedOriginal;
      if (extraIds.includes("studio-restore") && (original || (!saveDraft && !originalId))) {
        if (!original) throw Error("Alege fotografia originală pentru restaurare.");
        const c = document.createElement("canvas");
        if (original.width * original.height > 6_000_000)
          throw Error(
            "Restaurarea acceptă un original de maximum 6 megapixeli. Alege o versiune potrivită înainte de confirmare.",
          );
        c.width = original.width;
        c.height = original.height;
        c.getContext("2d")!.drawImage(original, 0, 0, c.width, c.height);
        originalId = await upload(
          await new Promise<Blob>((ok, no) =>
            c.toBlob((b) => (b ? ok(b) : no(Error("Imaginea nu poate fi salvată."))), "image/png"),
          ),
        );
      }
      const payload = {
        body: body.slug,
        version: body.version,
        melody,
        insideDesign: insideDesign || null,
        outsideDesign: hasExterior && outsideDesign ? outsideDesign : null,
        edition: edition || null,
        inside: insideDesign ? null : await read(inside),
        outside: hasExterior && !outsideDesign ? await read(outside) : null,
        original: originalId,
        insideBrief: brief,
        outsideBrief: hasExterior ? outerBrief : "",
        extras: extraIds,
        ...(saveDraft ? { revision } : { confirmed: true }),
      };
      const r = await fetch(
        saveDraft ? "/api/v1/workshop/draft" : "/api/v1/workshop/configurations",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const out = (await r.json()) as {
        data: { id: string; slug: string; total: number; revision: number };
        error?: string;
      };
      if (!r.ok) throw Error(out.error);
      if (saveDraft) {
        setRevision(out.data.revision);
        setStatus("Ciorna a fost salvată în cont.");
        return;
      }
      addWorkshop(out.data.id, out.data.slug, out.data.total);
      setInCart(true);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Configurația nu a putut fi salvată.");
    } finally {
      setBusy(false);
    }
  }
  function changeBody(next: string) {
    player.current?.pause();
    setPlaying(false);
    setInCart(false);
    setStatus("");
    const compatible = data.mechanisms.filter((m) => m.body === next && m.verified);
    if (!compatible.some((m) => m.slug === melody))
      setMelody(compatible.find((m) => m.slug === next)?.slug ?? compatible[0]?.slug ?? "");
    const allowedArt = data.designs.filter((d) =>
      (JSON.parse(d.body_slugs) as string[]).includes(next),
    );
    if (!allowedArt.some((d) => d.id === insideDesign)) setInsideDesign("");
    if (!allowedArt.some((d) => d.id === outsideDesign)) setOutsideDesign("");
    if (!data.editions.some((e) => e.id === edition && e.body === next)) setEdition("");
    setExtras((existing) =>
      existing.filter((id) =>
        data.extras.some(
          (e) =>
            e.id === id &&
            (!e.bodies || !JSON.parse(e.bodies).length || JSON.parse(e.bodies).includes(next)),
        ),
      ),
    );
    select(next);
  }
  const finish = storeText(body.slug === "kitten" ? "Bej" : "Negru");
  const name = `${storeText("Cutiuță Muzicală Personalizată")} (${finish}) (${storeText(selected?.title ?? "Alege melodia")})`;
  const [progress, setProgress] = useState(0);
  const player = useRef<HTMLAudioElement>(null);
  return (
    <div
      className="work-grid"
      onChangeCapture={() => trackGrowthEvent("personalization_start", { once: "atelier-start" })}
    >
      <div className="work-left">
        <button
          className="work-mobile"
          aria-expanded={!compact}
          onClick={() => setCompact(!compact)}
        >
          {storeText(compact ? "Extinde previzualizarea" : "Restrânge previzualizarea")}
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
          <strong>{name}</strong>
        </div>
      </div>
      <div className="work-controls">
        <section>
          <h2>{storeText("Corpul cutiuței")}</h2>
          <label>
            {storeText("Model și finisaj")}
            <select value={body.slug} onChange={(e) => changeBody(e.target.value)}>
              {data.bodies
                .filter((b) => ["kitten", "sunshine"].includes(b.slug))
                .map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {storeText(b.slug === "kitten" ? "Bej" : "Negru")}
                  </option>
                ))}
            </select>
          </label>
        </section>
        <section>
          <h2>{storeText("Melodia")}</h2>
          {options.length ? (
            <>
              <label>
                {storeText("Alege melodia")}
                <select
                  value={melody}
                  onChange={(e) => {
                    player.current?.pause();
                    setPlaying(false);
                    setProgress(0);
                    setMelody(e.target.value);
                  }}
                >
                  {options.map((m) => (
                    <option value={m.slug} key={m.slug}>
                      {storeText(m.title)}
                    </option>
                  ))}
                </select>
              </label>
              {audio.data?.url ? (
                <>
                  <audio
                    key={melody}
                    ref={player}
                    aria-label={storeText("Ascultă") + " " + storeText(selected?.title ?? "")}
                    onTimeUpdate={(e) => {
                      const a = e.currentTarget;
                      setProgress(a.duration ? a.currentTime / a.duration : 0);
                    }}
                    preload="none"
                    src={audio.data.url}
                    onPlay={() => setPlaying(true)}
                    onPause={() => setPlaying(false)}
                    onEnded={() => {
                      setPlaying(false);
                      setProgress(0);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const a = player.current;
                      if (!a) return;
                      if (playing) a.pause();
                      else void a.play().catch(() => setStatus("Audiția nu poate porni momentan."));
                    }}
                  >
                    {storeText(playing ? "Pauză" : "Ascultă melodia")}
                  </button>{" "}
                  <progress max={1} value={progress} aria-label={storeText("Progres audiție")} />
                </>
              ) : (
                <small>
                  {storeText(audio.isLoading ? "Se verifică audiția…" : "Audiție indisponibilă.")}
                </small>
              )}
            </>
          ) : (
            <p>{storeText("Atelierul verifică mecanismele alternative pentru acest corp.")}</p>
          )}
        </section>
        <section>
          <h2>{storeText("Imaginea interioară")}</h2>
          {savedInner && (
            <button
              onClick={() => {
                keepInner(null);
                keepOriginal(null);
              }}
            >
              {storeText("Elimină imaginea salvată")}
            </button>
          )}
          <DesignPicker
            options={designs}
            value={insideDesign}
            select={(id) => {
              setInsideDesign(id);
              setEdition("");
            }}
            width={p.innerWidth}
            height={p.innerDepth}
            onImage={setInnerArt}
          />
          {data.editions.some((e) => e.design_id === insideDesign && e.body === body.slug) && (
            <label>
              {storeText("Ediție")}
              <select value={edition} onChange={(e) => setEdition(e.target.value)}>
                <option value="">{storeText("Standard")}</option>
                {data.editions
                  .filter((e) => e.design_id === insideDesign && e.body === body.slug)
                  .map((e) => (
                    <option value={e.id} key={e.id}>
                      {storeText(e.name)}
                      {storeText(" · certificat inclus")}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {!insideDesign && (
            <PhotoEditor
              label={storeText("Fotografia de pe interior")}
              width={p.innerWidth}
              height={p.innerDepth}
              onOriginal={setOriginal}
              onRemove={() => {
                keepOriginal(null);
                keepInner(null);
              }}
              onChange={(url) => {
                if (url) {
                  keepInner(null);
                  keepOriginal(null);
                }
                setInside(url);
              }}
            />
          )}
        </section>
        <section className="work-finishing">
          <details>
            <summary>{storeText("Detalii de atelier")}</summary>
            {extras.length === 0 && (
              <p>{storeText("Momentan nu sunt disponibile opțiuni suplimentare.")}</p>
            )}
            {extras.map((e) => (
              <label className="work-extra" key={e.id}>
                <input
                  type="checkbox"
                  checked={extraIds.includes(e.id)}
                  onChange={(event) =>
                    setExtras(
                      event.target.checked
                        ? [...extraIds, e.id]
                        : extraIds.filter((x) => x !== e.id),
                    )
                  }
                />
                <span>
                  <strong>{storeText(e.name)}</strong>
                  <small>{storeText(e.description)}</small>
                </span>
                <b>+{storeText(money(e.price))}</b>
              </label>
            ))}
            {hasExterior && savedOuter && (
              <button onClick={() => keepOuter(null)}>
                {storeText("Elimină imaginea exterioară salvată")}
              </button>
            )}
            {hasExterior && (
              <DesignPicker
                options={designs}
                value={outsideDesign}
                select={setOutsideDesign}
                width={p.outerWidth}
                height={p.outerDepth}
                onImage={setOuterArt}
              />
            )}
            {hasExterior && !outsideDesign && (
              <PhotoEditor
                label={storeText("Fotografia de pe exterior")}
                width={p.outerWidth}
                height={p.outerDepth}
                onChange={(url) => {
                  if (url) keepOuter(null);
                  setOutside(url);
                }}
              />
            )}
          </details>
        </section>
        <section>
          <h2>{storeText("Design realizat în atelier")}</h2>
          <p>
            {storeText(
              "În locul unei fotografii poți descrie compoziția dorită. Atelierul va lucra după specificațiile confirmate aici.",
            )}
          </p>
          <label>
            {storeText("Descriere interior")}
            <textarea maxLength={1000} value={brief} onChange={(e) => setBrief(e.target.value)} />
          </label>
          {hasExterior && (
            <label>
              {storeText("Descriere exterior")}
              <textarea
                maxLength={1000}
                value={outerBrief}
                onChange={(e) => setOuterBrief(e.target.value)}
              />
            </label>
          )}
        </section>
        <section className="work-total">
          <h2>{storeText("Configurația ta")}</h2>
          <ReturnBenefit />
          <button disabled={busy} onClick={() => void submit(true)}>
            {storeText("Salvează ciorna în cont")}
          </button>
          <p role="status">{storeText(status)}</p>
          <p>{name}</p>
          <p>
            {storeText("Interior ·")}{" "}
            {insideDesign
              ? storeText(designs.find((d) => d.id === insideDesign)?.name)
              : inside
                ? storeText("fotografie proprie")
                : brief || storeText("design de ales")}
          </p>
          {hasExterior && (
            <p>
              {storeText("Exterior ·")}{" "}
              {outsideDesign
                ? storeText(designs.find((d) => d.id === outsideDesign)?.name)
                : outside
                  ? storeText("fotografie proprie")
                  : outerBrief || storeText("fotografie de ales")}
            </p>
          )}
          <div>
            <span>{storeText("Cutiuță personalizată")}</span>
            <strong>{storeText(money(data.base))}</strong>
          </div>
          {extras
            .filter((e) => extraIds.includes(e.id))
            .map((e) => (
              <div key={e.id}>
                <span>{storeText(e.name)}</span>
                <strong>{storeText(money(e.price))}</strong>
              </div>
            ))}
          <div className="work-price">
            <span>{storeText("Total estimat")}</span>
            <strong>{storeText(money(workshopTotal(data.base, data.extras, extraIds)))}</strong>
          </div>
          {body.available &&
          selected?.available &&
          extraIds.every((id) => extras.some((e) => e.id === id && e.status === "active")) ? (
            <>
              <button
                className="magic-button"
                disabled={
                  busy ||
                  (!inside && brief.trim().length < 12) ||
                  (hasExterior && !outside && outerBrief.trim().length < 12)
                }
                onClick={() => void submit()}
              >
                {storeText(busy ? "Se salvează…" : "Confirm configurația și adaug în coș")}
              </button>

              {inCart && <Link to="/comanda">{storeText("Continuă la comandă")}</Link>}
            </>
          ) : (
            <small>
              {storeText("Configurația aleasă include o componentă sau un serviciu indisponibil.")}
            </small>
          )}
        </section>
      </div>
    </div>
  );
}
