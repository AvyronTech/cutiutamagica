import { playStoreAudio, stopStoreAudio } from "@/lib/store-audio";
import { useDisplayMoney } from "@/store/store-preferences-context";
import { ChevronRight, CreditCard, Play, Square, Truck } from "lucide-react";
import { isEnglishStore, storeText } from "@/i18n/storefront";
import { trackGrowthEvent } from "@/lib/growth-events";
import { ReturnBenefit } from "@/components/workshop/ReturnBenefit";
import { getPublicShippingPolicy } from "@/lib/shipping-policy.functions";
import { estimatedCourierBani, type PublicShippingPolicy } from "@/lib/shipping-seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { seoHead } from "@/lib/seo-head";
import { useShop } from "@/store/shop";
import {
  type WorkshopBody,
  type WorkshopCatalog,
  workshopTotal,
  workshopMelodyTitle,
} from "@/lib/workshop";
import Preview from "@/components/workshop/Preview";
import type { WorkshopCheckout } from "@/components/checkout/CheckoutPage";
import { DesignPicker } from "@/components/workshop/DesignPicker";
import PhotoEditor from "@/components/workshop/PhotoEditor";
import type { WorkshopPhotoPreview } from "@/lib/workshop-image";
import type { WorkshopCrop } from "@/lib/workshop";
import { reviewApi, type Reviewer } from "@/lib/reviews";
import "@/components/workshop/workshop.css";

const InlineCheckout = lazy(() =>
  import("@/components/checkout/CheckoutPage").then(({ CheckoutPage }) => ({
    default: CheckoutPage,
  })),
);

export const Route = createFileRoute("/personalizeaza")({
  validateSearch: (raw: Record<string, unknown>): { model?: string } =>
    typeof raw.model === "string" ? { model: raw.model } : {},
  loader: () => getPublicShippingPolicy(),
  component: WorkshopPage,
  head: () =>
    seoHead({
      title: "Cutiuță muzicală personalizată cu poză | Cutiuța Magică",
      description:
        "Creează un cadou cu fotografia ta și o melodie la alegere. Alege o cutiuță muzicală bej sau neagră și verifică imaginea de pe capac în 3D.",
      path: "/personalizeaza",
      image: "/partajare/personalizeaza.jpg",
      imageAlt: "Cutiuță muzicală personalizată în atelierul Cutiuța Magică",
    }),
});
type Draft = {
  body: string;
  version: number;
  melody: string;
  inside: string | null;
  outside: string | null;
  original: string | null;
  insideCrop?: WorkshopCrop | null;
  outsideCrop?: WorkshopCrop | null;
  insideBrief: string;
  outsideBrief: string;
  insideDesign: string | null;
  outsideDesign: string | null;
  edition: string | null;
  extras: string[];
  revision: number;
};
function WorkshopPage() {
  const shipping = Route.useLoaderData();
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
      const availableDesigns = new Set(
        query.data?.designs
          .filter((design) => (JSON.parse(design.body_slugs) as string[]).includes(restored.body))
          .map((design) => design.id),
      );
      const insideDesign =
        restored.insideDesign && availableDesigns.has(restored.insideDesign)
          ? restored.insideDesign
          : null;
      const outsideDesign =
        restored.outsideDesign && availableDesigns.has(restored.outsideDesign)
          ? restored.outsideDesign
          : null;
      setDraft({
        ...restored,
        extras: availableExtras,
        insideDesign,
        outsideDesign,
        edition: insideDesign ? restored.edition : null,
      });
      select(restored.body);
      const changed =
        availableExtras.length !== restored.extras.length ||
        insideDesign !== (restored.insideDesign ?? null) ||
        outsideDesign !== (restored.outsideDesign ?? null);
      updateDraftMessage(
        changed
          ? "Ciornă încărcată. Verifică imaginile și serviciile disponibile."
          : "Ciornă încărcată.",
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
          shipping={shipping}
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
      <ReturnBenefit footer />
    </div>
  );
}
function Editor({
  body,
  data,
  shipping,
  select,
  photo,
  initialMelody,
  draft,
}: {
  initialMelody?: string;
  draft: Draft | null;
  body: WorkshopBody;
  data: WorkshopCatalog;
  shipping: PublicShippingPolicy | null;
  select: (slug: string) => void;
  photo: string;
}) {
  const money = useDisplayMoney();
  const { addWorkshop, hydrated } = useShop();
  const queryClient = useQueryClient();
  const account = useQuery({
    queryKey: ["reviewer"],
    queryFn: () => reviewApi<Reviewer | null>("/api/v1/reviewer"),
    retry: false,
    staleTime: 30_000,
  });
  const [directCheckout, setDirectCheckout] = useState<WorkshopCheckout | null>(null);
  const confirming = useRef(false);
  const deliveryTrigger = useRef<HTMLButtonElement>(null);
  const closeDirectCheckout = useCallback(() => {
    setDirectCheckout(null);
    requestAnimationFrame(() => deliveryTrigger.current?.focus());
  }, []);
  const [original, setOriginal] = useState<ImageBitmap | null>(null),
    [brief, setBrief] = useState(draft?.insideBrief ?? ""),
    [outerBrief, setOuterBrief] = useState(draft?.outsideBrief ?? ""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false),
    [inCart, setInCart] = useState(false),
    [needsAccount, setNeedsAccount] = useState(false);
  const extras = data.extras.filter(
    (e) => !e.bodies || !JSON.parse(e.bodies).length || JSON.parse(e.bodies).includes(body.slug),
  );
  const options = data.mechanisms.filter((m) => m.body === body.slug && m.verified);
  const [chosenMelody, setMelody] = useState<string>();
  const selected =
    options.find((m) => m.slug === chosenMelody) ??
    options.find((m) => m.slug === draft?.melody) ??
    options.find((m) => m.slug === initialMelody && m.available) ??
    options.find((m) => m.slug === body.slug && m.available) ??
    options.find((m) => m.available) ??
    options[0];
  const melody = selected?.slug ?? "";
  const [insideDesign, setInsideDesign] = useState(draft?.insideDesign ?? ""),
    [outsideDesign, setOutsideDesign] = useState(draft?.outsideDesign ?? ""),
    [innerArt, setInnerArt] = useState<string | null>(null),
    [outerArt, setOuterArt] = useState<string | null>(null),
    [edition, setEdition] = useState(draft?.edition ?? "");
  const designs = data.designs.filter((d) =>
    (JSON.parse(d.body_slugs) as string[]).includes(body.slug),
  );
  const [insidePhoto, setInside] = useState<WorkshopPhotoPreview | null>(null),
    [outsidePhoto, setOutside] = useState<WorkshopPhotoPreview | null>(null),
    [innerPending, setInnerPending] = useState(false),
    [outerPending, setOuterPending] = useState(false),
    [extraIds, setExtras] = useState<string[]>(() =>
      (draft?.extras ?? []).filter((id) => extras.some((e) => e.id === id)),
    ),
    [playing, setPlaying] = useState(false),
    [compact, setCompact] = useState(false);
  const uploadedPhotos = useRef(new WeakMap<Blob, string>());
  const uploadedOriginals = useRef(new WeakMap<ImageBitmap, string>());
  const [savedOriginal, keepOriginal] = useState(draft?.original ?? null);
  const [savedInner, keepInner] = useState(draft?.inside ?? null),
    [savedOuter, keepOuter] = useState(draft?.outside ?? null),
    [savedInnerCrop, keepInnerCrop] = useState(draft?.insideCrop ?? null),
    [savedOuterCrop, keepOuterCrop] = useState(draft?.outsideCrop ?? null),
    [revision, setRevision] = useState(draft?.revision ?? 0);
  const own = (id: string) => "/api/v1/workshop/images/" + id;
  const inside = insideDesign
      ? innerArt
      : (insidePhoto?.url ?? (savedInner ? own(savedInner) : null)),
    outside = outsideDesign
      ? outerArt
      : (outsidePhoto?.url ?? (savedOuter ? own(savedOuter) : null));
  const configurationTotal = workshopTotal(data.base, data.extras, extraIds);
  const shippingEstimate = estimatedCourierBani(shipping, data.base);
  const hasExterior = extraIds.includes("studio-exterior"),
    p = body.profile;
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
  const currentDraft = useMemo(
    () => ({
      body: body.slug,
      version: body.version,
      melody,
      insideDesign,
      outsideDesign,
      edition,
      brief,
      outerBrief,
      extraIds,
      insidePhoto,
      outsidePhoto,
      savedInner,
      savedOuter,
      savedInnerCrop,
      savedOuterCrop,
      savedOriginal,
      original,
    }),
    [
      body.slug,
      body.version,
      melody,
      insideDesign,
      outsideDesign,
      edition,
      brief,
      outerBrief,
      extraIds,
      insidePhoto,
      outsidePhoto,
      savedInner,
      savedOuter,
      savedInnerCrop,
      savedOuterCrop,
      savedOriginal,
      original,
    ],
  );
  const attemptedDraft = useRef(currentDraft);
  const revisionConflict = useRef(false);
  const autoSave = useRef<() => void>(() => undefined);

  async function submit(intent: "cart" | "draft" | WorkshopCheckout["initialPanel"] = "cart") {
    if (
      confirming.current ||
      (!insideDesign && innerPending) ||
      (hasExterior && !outsideDesign && outerPending)
    )
      return;
    confirming.current = true;
    const saveDraft = intent === "draft";
    if (saveDraft) attemptedDraft.current = currentDraft;
    setNeedsAccount(false);
    setBusy(true);
    setStatus("");
    if (!saveDraft) setInCart(false);
    try {
      const upload = async (blob: Blob) => {
        const previous = uploadedPhotos.current.get(blob);
        if (previous) return previous;
        const r = await fetch("/api/v1/workshop/images", {
          method: "POST",
          headers: { "content-type": "image/png" },
          body: blob,
        });
        const out = (await r.json()) as { data: { id: string }; error?: string };
        if (r.status === 401) setNeedsAccount(true);
        if (!r.ok) throw Error(out.error);
        uploadedPhotos.current.set(blob, out.data.id);
        return out.data.id;
      };
      const restore = extraIds.includes("studio-restore");
      let originalId = restore ? savedOriginal : null;
      if (restore && original) {
        originalId = uploadedOriginals.current.get(original) ?? null;
        if (!originalId) {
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
              c.toBlob(
                (b) => (b ? ok(b) : no(Error("Imaginea nu poate fi salvată."))),
                "image/png",
              ),
            ),
          );
          uploadedOriginals.current.set(original, originalId);
        }
      }
      if (restore && !saveDraft && !originalId)
        throw Error("Alege fotografia originală pentru restaurare.");
      const insideId = insideDesign
        ? null
        : insidePhoto
          ? await upload(insidePhoto.blob)
          : savedInner;
      const outsideId =
        !hasExterior || outsideDesign
          ? null
          : outsidePhoto
            ? await upload(outsidePhoto.blob)
            : savedOuter;
      const payload = {
        body: body.slug,
        version: body.version,
        melody,
        insideDesign: insideDesign || null,
        outsideDesign: hasExterior && outsideDesign ? outsideDesign : null,
        edition: edition || null,
        inside: insideId,
        outside: outsideId,
        insideCrop: insideId ? (insidePhoto?.crop ?? savedInnerCrop) : null,
        outsideCrop: outsideId ? (outsidePhoto?.crop ?? savedOuterCrop) : null,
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
      if (r.status === 401) setNeedsAccount(true);
      if (saveDraft && r.status === 409) revisionConflict.current = true;
      if (!r.ok) throw Error(out.error);
      if (saveDraft) {
        setRevision(out.data.revision);
        revisionConflict.current = false;
        setStatus("Ciorna a fost salvată în cont.");
        return;
      }
      attemptedDraft.current = currentDraft;
      void queryClient.invalidateQueries({ queryKey: ["reviewer"] });
      if (intent === "cart") {
        addWorkshop(out.data.id, out.data.slug, out.data.total);
        setInCart(true);
      } else {
        setDirectCheckout({
          configurationId: out.data.id,
          totalBani: out.data.total,
          title: name,
          initialPanel: intent,
          onEdit: closeDirectCheckout,
        });
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Configurația nu a putut fi salvată.");
    } finally {
      confirming.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    autoSave.current = () => {
      if (!revisionConflict.current) void submit("draft");
    };
  });
  useEffect(() => {
    // Keep casual visits and guest previews out of the server-side draft registry.
    if (
      !account.data ||
      busy ||
      directCheckout ||
      (!insideDesign && innerPending) ||
      (hasExterior && !outsideDesign && outerPending) ||
      attemptedDraft.current === currentDraft
    )
      return;
    const timer = window.setTimeout(() => autoSave.current(), 2200);
    return () => window.clearTimeout(timer);
  }, [
    account.data,
    busy,
    currentDraft,
    directCheckout,
    innerPending,
    outerPending,
    hasExterior,
    insideDesign,
    outsideDesign,
  ]);
  function changeBody(next: string) {
    if (player.current) {
      player.current.pause();
      player.current.currentTime = 0;
    }
    setProgress(0);
    setPlaying(false);
    setInCart(false);
    setStatus("");
    const available = data.mechanisms.filter((m) => m.body === next && m.verified && m.available);
    setMelody(available.some((m) => m.slug === melody) ? melody : undefined);
    const allowedArt = data.designs.filter((d) =>
      (JSON.parse(d.body_slugs) as string[]).includes(next),
    );
    if (!allowedArt.some((d) => d.id === insideDesign)) setInsideDesign("");
    if (!allowedArt.some((d) => d.id === outsideDesign)) setOutsideDesign("");
    if (!data.editions.some((e) => e.id === edition && e.body === next)) setEdition("");
    const nextProfile = data.bodies.find((entry) => entry.slug === next)?.profile;
    if (
      nextProfile &&
      (nextProfile.innerWidth !== p.innerWidth || nextProfile.innerDepth !== p.innerDepth)
    ) {
      keepInner(null);
      keepInnerCrop(null);
      if (!insidePhoto) keepOriginal(null);
    }
    if (
      nextProfile &&
      (nextProfile.outerWidth !== p.outerWidth || nextProfile.outerDepth !== p.outerDepth)
    ) {
      keepOuter(null);
      keepOuterCrop(null);
    }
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
  const availableToBuy =
    Boolean(body.available && selected?.available) &&
    extraIds.every((id) => extras.some((extra) => extra.id === id && extra.status === "active"));
  const canConfirm =
    availableToBuy &&
    hydrated &&
    !busy &&
    !(!insideDesign && innerPending) &&
    !(hasExterior && !outsideDesign && outerPending) &&
    Boolean(inside || insideDesign || brief.trim().length >= 12) &&
    (!hasExterior || Boolean(outside || outsideDesign || outerBrief.trim().length >= 12));
  const [progress, setProgress] = useState(0);
  const player = useRef<HTMLAudioElement>(null);
  const toggleMelody = () => {
    const a = player.current;
    if (!a) return;
    if (!a.paused) {
      stopStoreAudio(a);
      a.currentTime = 0;
      setProgress(0);
    } else
      void playStoreAudio(a).catch((error) => {
        if (error?.name !== "AbortError") setStatus("Audiția nu poate porni momentan.");
      });
  };
  useEffect(() => {
    const stop = () => {
      if (document.hidden) {
        stopStoreAudio(player.current);
        setPlaying(false);
      }
    };
    document.addEventListener("visibilitychange", stop);
    return () => document.removeEventListener("visibilitychange", stop);
  }, []);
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
            audioAvailable={!!audio.data?.url}
            onCrank={toggleMelody}
          />
        </div>
        <div className="work-caption">
          <strong>{name}</strong>
        </div>
      </div>
      <div className="work-controls" hidden={Boolean(directCheckout)}>
        <div className="work-choices">
          <section className="work-body-choice">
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
          <section className="work-melody-choice">
            <h2>{storeText("Melodia")}</h2>
            {options.length ? (
              <>
                <label>
                  {storeText("Melodia")}
                  <span className="work-melody-field">
                    <span className="work-melody-selected" aria-hidden="true">
                      {storeText(selected?.title ?? "Alege melodia")}
                    </span>
                    <select
                      aria-label={storeText("Alege melodia")}
                      value={melody}
                      onChange={(e) => {
                        stopStoreAudio(player.current);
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
                  </span>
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
                      className="work-audio-toggle"
                      onClick={toggleMelody}
                      aria-label={storeText(playing ? "Oprește melodia" : "Ascultă melodia")}
                      aria-pressed={playing}
                    >
                      {playing ? (
                        <Square size={16} fill="currentColor" aria-hidden />
                      ) : (
                        <Play size={16} fill="currentColor" aria-hidden />
                      )}
                    </button>
                    <progress max={1} value={progress} aria-label={storeText("Progres audiție")} />
                  </>
                ) : (
                  <small>
                    {storeText(audio.isLoading ? "Se verifică audiția…" : "Audiție indisponibilă.")}
                  </small>
                )}
              </>
            ) : (
              <p>
                {storeText(
                  "Melodiile nu sunt disponibile momentan. Poți explora în continuare cutiuța.",
                )}
              </p>
            )}
          </section>
        </div>
        <section>
          <h2>{storeText("Imaginea interioară")}</h2>
          {savedInner && (
            <button
              onClick={() => {
                keepInner(null);
                keepInnerCrop(null);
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
          <PhotoEditor
            label={storeText("Fotografia de pe interior")}
            width={p.innerWidth}
            height={p.innerDepth}
            inactive={!!insideDesign}
            onSelect={() => {
              setInsideDesign("");
              setEdition("");
              keepInner(null);
              keepInnerCrop(null);
              keepOriginal(null);
            }}
            onOriginal={setOriginal}
            onPending={setInnerPending}
            onRemove={() => {
              keepOriginal(null);
              keepInner(null);
              keepInnerCrop(null);
            }}
            onChange={setInside}
          />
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
              <button
                onClick={() => {
                  keepOuter(null);
                  keepOuterCrop(null);
                }}
              >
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
                onSelect={() => {
                  keepOuter(null);
                  keepOuterCrop(null);
                }}
                onPending={setOuterPending}
                onChange={setOutside}
              />
            )}
          </details>
        </section>
        <section className="work-brief">
          <details>
            <summary>{storeText("Design realizat în atelier")}</summary>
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
          </details>
        </section>
        <section className="work-total">
          <h2>{storeText("Configurația ta")}</h2>
          <button
            disabled={
              busy ||
              (!insideDesign && innerPending) ||
              (hasExterior && !outsideDesign && outerPending)
            }
            onClick={() => void submit("draft")}
          >
            {storeText("Salvează ciorna în cont")}
          </button>
          {status && <p role="status">{storeText(status)}</p>}
          {needsAccount && (
            <Link to="/cont" target="_blank" rel="noopener">
              {storeText("Deschide contul într-o filă nouă")}
            </Link>
          )}
          <p>
            {storeText("Interior ·")}{" "}
            {insideDesign
              ? storeText(designs.find((d) => d.id === insideDesign)?.name)
              : inside
                ? storeText("fotografie proprie")
                : storeText(brief.trim() ? "Design în atelier" : "Alege o imagine")}
          </p>
          {hasExterior && (
            <p>
              {storeText("Exterior ·")}{" "}
              {outsideDesign
                ? storeText(designs.find((d) => d.id === outsideDesign)?.name)
                : outside
                  ? storeText("fotografie proprie")
                  : storeText(outerBrief.trim() ? "Design în atelier" : "Alege o imagine")}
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
          <div>
            <span>{storeText("Transport estimat")}</span>
            <strong>
              {shippingEstimate == null
                ? storeText("La checkout")
                : shippingEstimate === 0
                  ? storeText("Gratuit")
                  : money(shippingEstimate)}
            </strong>
          </div>
          <div className="work-price">
            <span>{storeText(shippingEstimate == null ? "Subtotal" : "Total estimat")}</span>
            <strong>{money(configurationTotal + (shippingEstimate ?? 0))}</strong>
          </div>
          {shippingEstimate !== 0 && (
            <small>{storeText("Tariful final de livrare apare la checkout.")}</small>
          )}
          {availableToBuy ? (
            <>
              <div className="work-checkout-actions" aria-label={storeText("Comandă din atelier")}>
                <button
                  ref={deliveryTrigger}
                  type="button"
                  disabled={!canConfirm}
                  onClick={() => void submit("delivery")}
                >
                  <Truck size={19} aria-hidden />
                  <span>{storeText("Livrare")}</span>
                  <ChevronRight size={16} aria-hidden />
                </button>
                <button type="button" disabled={!canConfirm} onClick={() => void submit("payment")}>
                  <CreditCard size={19} aria-hidden />
                  <span>{storeText("Plată")}</span>
                  <ChevronRight size={16} aria-hidden />
                </button>
              </div>
              <button
                className="magic-button"
                disabled={!canConfirm}
                onClick={() => void submit("cart")}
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
      {directCheckout && (
        <Suspense
          fallback={
            <p role="status" className="work-checkout-status">
              {storeText("Pregătim comanda…")}
            </p>
          }
        >
          <InlineCheckout workshop={directCheckout} />
        </Suspense>
      )}
    </div>
  );
}
