import {
  workshopFallingMechanismSlug,
  workshopPreviewAudioPath,
  workshopRoseMechanismSlug,
  workshopSunshineRefrainSlug,
} from "@/lib/melody-title";
import { JournalReadingLink } from "@/features/journal/components/JournalReadingLink";
import { playStoreAudio, stopStoreAudio } from "@/lib/store-audio";
import { ProductReviews } from "@/components/site/ProductReviews";
import { getPublicReviews } from "@/lib/reviews.functions";
import { useDisplayMoney } from "@/store/store-preferences-context";
import { ChevronRight, CreditCard, Play, Square, Truck } from "lucide-react";
import { isEnglishStore, storeText } from "@/i18n/storefront";
import { trackGrowthEvent } from "@/lib/growth-events";
import { ReturnBenefit } from "@/components/workshop/ReturnBenefit";
import { getPublicShippingPolicy } from "@/lib/shipping-policy.functions";
import type { PublicShippingPolicy } from "@/lib/shipping-seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { seoHead } from "@/lib/seo-head";
import { useShop } from "@/store/shop";
import {
  type WorkshopBody,
  type WorkshopCatalog,
  workshopTotal,
  workshopMelodyOptions,
  workshopMelodyTitle,
} from "@/lib/workshop";
import Preview from "@/components/workshop/Preview";
import type { WorkshopCheckout } from "@/components/checkout/CheckoutPage";
import { DesignPicker } from "@/components/workshop/DesignPicker";
import PhotoEditor from "@/components/workshop/PhotoEditor";
import type { WorkshopPhotoPreview } from "@/lib/workshop-image";
import type { WorkshopCrop } from "@/lib/workshop";
import { reviewApi, type Reviewer } from "@/lib/reviews";
import {
  fetchWorkshopDraft,
  workshopDraftKey,
  workshopDraftPath,
  type WorkshopDraft,
} from "@/lib/workshop-draft";
import {
  reconcileWorkshopRecovery,
  formatRecoveryIssue,
  type WorkshopRecovery,
} from "@/lib/workshop-recovery";
import { storefrontRequest } from "@/lib/storefront-request";
import { isCurrentCustomer } from "@/lib/customer-session";
import workshopStyles from "@/components/workshop/workshop.css?url";

const InlineCheckout = lazy(() =>
  import("@/components/checkout/CheckoutPage").then(({ CheckoutPage }) => ({
    default: CheckoutPage,
  })),
);

export const Route = createFileRoute("/personalizeaza")({
  validateSearch: (
    raw: Record<string, unknown>,
  ): { model?: string; resume?: boolean; recovery?: string } => ({
    model: typeof raw.model === "string" ? raw.model : undefined,
    resume: raw.resume === true ? true : undefined,
    recovery:
      typeof raw.recovery === "string" && /^[a-f0-9-]{36}$/.test(raw.recovery)
        ? raw.recovery
        : undefined,
  }),
  loader: async () => {
    const [shipping, reviews] = await Promise.all([
      getPublicShippingPolicy(),
      getPublicReviews({ data: { slug: null, scope: "workshop" } }),
    ]);
    return { shipping, reviews };
  },
  component: WorkshopPage,
  head: ({ match }) => {
    const seo = seoHead({
      title: "Cutiuță muzicală personalizată cu poză | Cutiuța Magică",
      description:
        "Alege o cutie muzicală bej sau neagră și o piesă din selecția atelierului. Verifică în 3D cum arată fotografia în interiorul capacului.",
      path: "/personalizeaza",
      robots:
        match.search.model || match.search.resume || match.search.recovery
          ? "noindex, nofollow"
          : undefined,
      image: "/partajare/personalizeaza-atelier.jpg",
      sharedImage: true,
      imageAlt: "Modelele bej și negru în configuratorul 3D Cutiuța Magică, cu imagini pe capac",
    });
    return {
      ...seo,
      links: [
        ...seo.links,
        {
          rel: "preload",
          as: "image",
          href: "/scenes/workshop-story-v1-960.avif",
          type: "image/avif",
          media: "(max-width: 760px)",
          fetchPriority: "high",
        },
        {
          rel: "preload",
          as: "image",
          href: "/scenes/workshop-story-v1-1672.avif",
          type: "image/avif",
          media: "(min-width: 761px)",
          fetchPriority: "high",
        },
        { rel: "stylesheet", href: workshopStyles },
      ],
    };
  },
});
function WorkshopPage() {
  const { shipping, reviews } = Route.useLoaderData();
  const { model, resume, recovery } = Route.useSearch(),
    { products } = useShop();
  const query = useQuery({
    queryKey: ["workshop-catalog"],
    queryFn: async () => {
      const r = await fetch("/api/v1/workshop");
      if (!r.ok) throw Error();
      return ((await r.json()) as { data: WorkshopCatalog }).data;
    },
  });
  const account = useQuery({
    queryKey: ["reviewer"],
    queryFn: () => reviewApi<Reviewer | null>("/api/v1/reviewer"),
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: "always",
  });
  const draftQuery = useQuery({
    queryKey: workshopDraftKey(account.data?.id),
    queryFn: ({ signal }) => fetchWorkshopDraft(signal),
    enabled: Boolean(account.data?.id),
  });
  const recoveryQuery = useQuery({
    queryKey: ["workshop-recovery", account.data?.id, recovery],
    enabled: Boolean(recovery && account.data?.id),
    retry: false,
    queryFn: async () => {
      const r = await storefrontRequest(`/api/v1/workshop/configurations/${recovery}/recovery`);
      if (!r.ok) throw Error("Personalizarea nu poate fi redeschisă.");
      return ((await r.json()) as { data: WorkshopRecovery }).data;
    },
  });
  const restoredRecovery =
    recovery && recoveryQuery.data && query.data
      ? reconcileWorkshopRecovery(recoveryQuery.data, query.data)
      : null;
  const [draft, setDraft] = useState<WorkshopDraft | null>(null);
  const [selected, select] = useState<string | undefined>();
  const lastOwner = useRef<string | null>(null);
  const [editorEpoch, setEditorEpoch] = useState(0);
  useEffect(() => {
    const owner = account.data?.id ?? null;
    if (lastOwner.current && lastOwner.current !== owner) setEditorEpoch((n) => n + 1);
    lastOwner.current = owner;
  }, [account.data?.id]);
  const loaded = useRef(false);
  useEffect(() => {
    loaded.current = false;
    setDraft(null);
    select(model);
  }, [model, resume, recovery, account.data?.id]);
  useEffect(() => {
    const restored = draftQuery.data;
    const catalog = query.data;
    if (!resume || loaded.current || !restored?.cartPending || !catalog) return;
    if (!catalog.bodies.some((body) => body.slug === restored.body)) return;
    const extras = new Set(catalog.extras.map((extra) => extra.id));
    const designs = new Set(
      catalog.designs
        .filter((design) => (JSON.parse(design.body_slugs) as string[]).includes(restored.body))
        .map((design) => design.id),
    );
    loaded.current = true;
    const insideDesign = designs.has(restored.insideDesign ?? "") ? restored.insideDesign : null;
    setDraft({
      ...restored,
      extras: restored.extras.filter((id) => extras.has(id)),
      insideDesign,
      outsideDesign: designs.has(restored.outsideDesign ?? "") ? restored.outsideDesign : null,
      edition: insideDesign ? restored.edition : null,
    });
    select(restored.body);
  }, [resume, query.data, draftQuery.data]);
  const data = query.data,
    body =
      data?.bodies.find(
        (b) =>
          ["kitten", "sunshine"].includes(b.slug) &&
          b.slug === (selected ?? restoredRecovery?.draft.body ?? model),
      ) ??
      data?.bodies.find((b) => b.slug === "kitten") ??
      data?.bodies.find((b) => b.slug === "sunshine");
  const recoveryBodyMissing = Boolean(
    restoredRecovery &&
    !data?.bodies.some(
      (b) => b.slug === restoredRecovery.draft.body && ["kitten", "sunshine"].includes(b.slug),
    ),
  );
  return (
    <div className="workshop workshop--page">
      <header className="work-intro">
        <Link to="/produse">{storeText("Colecția de cutiuțe")}</Link>
        <h1>
          {storeText("Cutiuța muzicală ")}
          <em>{storeText("personalizată")}</em>
        </h1>
        <p>
          {storeText(
            "Alege lemnul bej sau negru și o melodie din selecția atelierului. În interiorul capacului poți pune fotografia ta sau o imagine din colecție. Verifică încadrarea în 3D.",
          )}
        </p>
      </header>
      {recovery && (account.isLoading || recoveryQuery.isLoading || query.isLoading) ? (
        <p role="status">{storeText("Se deschide atelierul…")}</p>
      ) : recovery && (!restoredRecovery || recoveryBodyMissing) ? (
        <div role="alert" className="rounded-xl border p-4">
          <p>{storeText("Personalizarea nu poate fi redeschisă în această formă.")}</p>
          {restoredRecovery?.issues.map((issue) => (
            <p key={issue}>{formatRecoveryIssue(issue, isEnglishStore())}</p>
          ))}
          <Link to="/personalizeaza">{storeText("Alege o nouă personalizare")}</Link>
        </div>
      ) : query.isLoading || (resume && (account.isLoading || draftQuery.isLoading)) ? (
        <div className="work-loading" aria-busy="true">
          <p role="status">{storeText("Se deschide atelierul…")}</p>
        </div>
      ) : data && body ? (
        <Editor
          key={
            recovery
              ? `recovery-${recovery}-${editorEpoch}`
              : draft
                ? `saved-${draft.revision}`
                : `editor-${model ?? "fresh"}-${editorEpoch}`
          }
          initialMelody={model}
          draft={restoredRecovery?.draft ?? draft}
          recoveryId={recovery}
          recoveryIssues={restoredRecovery?.issues ?? []}
          draftState={draftQuery.data}
          draftLoading={Boolean(account.data?.id) && draftQuery.isPending}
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
      <p className="mt-3 max-w-prose">
        <JournalReadingLink topic="workshop" className="underline underline-offset-4" />
      </p>
      <ReturnBenefit footer />
      <ProductReviews
        scope="workshop"
        slug="kitten"
        name="Cutiuță muzicală personalizată"
        initial={reviews}
        products={(data?.bodies ?? [])
          .filter((model) => ["kitten", "sunshine"].includes(model.slug))
          .map((model) => ({ id: model.slug, name: model.slug === "kitten" ? "Bej" : "Negru" }))}
      />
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
  draftState,
  draftLoading,
  onGiftConfirmed,
  recoveryId,
  recoveryIssues = [],
}: {
  recoveryId?: string;
  recoveryIssues?: string[];
  initialMelody?: string;
  draft: WorkshopDraft | null;
  draftState: WorkshopDraft | null | undefined;
  draftLoading: boolean;
  onGiftConfirmed?: (config: GiftWorkshopSelection) => void;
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
  const [directCheckout, setDirectCheckout] = useState<Omit<
    WorkshopCheckout,
    "open" | "onClose" | "onRestoreFocus"
  > | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const confirming = useRef(false);
  const savedCartId = useRef<string | null>(null);
  const checkoutTrigger = useRef<HTMLButtonElement>(null);
  const insideInput = useRef<HTMLInputElement>(null);
  const outsideInput = useRef<HTMLInputElement>(null);
  const closeDirectCheckout = useCallback(() => setCheckoutOpen(false), []);
  const restoreCheckoutFocus = useCallback(() => checkoutTrigger.current?.focus(), []);
  const [original, setOriginal] = useState<ImageBitmap | null>(null),
    [brief, setBrief] = useState(draft?.insideBrief ?? ""),
    [outerBrief, setOuterBrief] = useState(draft?.outsideBrief ?? ""),
    [status, setStatus] = useState(""),
    [statusAtSummary, setStatusAtSummary] = useState(false),
    [busy, setBusy] = useState(false),
    [inCart, setInCart] = useState(false),
    [needsAccount, setNeedsAccount] = useState(false);
  const extras = data.extras.filter(
    (e) =>
      (!onGiftConfirmed || e.id !== "studio-fragrance") &&
      (!e.bodies || !JSON.parse(e.bodies).length || JSON.parse(e.bodies).includes(body.slug)),
  );
  const compatible = data.mechanisms.filter((m) => m.body === body.slug && m.verified);
  const [chosenMelody, setMelody] = useState<string | undefined>(
    recoveryId ? (draft?.melody ?? "") : undefined,
  );
  const options = workshopMelodyOptions(compatible, body.slug, chosenMelody ?? draft?.melody);
  const [recoveryAcknowledged, acknowledgeRecovery] = useState(!recoveryId);
  const selected = recoveryId
    ? options.find((m) => m.slug === chosenMelody && m.available)
    : (options.find((m) => m.slug === chosenMelody) ??
      options.find((m) => m.slug === draft?.melody) ??
      options.find((m) => m.slug === initialMelody && m.available) ??
      options.find((m) => m.slug === body.slug && m.available) ??
      options.find((m) => m.available) ??
      options[0]);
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
    [revision, setRevision] = useState<number | null>(draft?.revision ?? null);
  const own = (id: string) => "/api/v1/workshop/images/" + id;
  const inside = insideDesign
      ? innerArt
      : (insidePhoto?.url ?? (savedInner ? own(savedInner) : null)),
    outside = outsideDesign
      ? outerArt
      : (outsidePhoto?.url ?? (savedOuter ? own(savedOuter) : null));
  const configurationTotal = workshopTotal(data.base, data.extras, extraIds);
  const lockerReference = shipping?.lockerPriceBani;
  const hasExterior = extraIds.includes("studio-exterior"),
    p = body.profile;
  const usesBundledAudio = melody === workshopRoseMechanismSlug;
  const audio = useQuery({
    queryKey: ["workshop-audio", melody],
    enabled:
      !!melody &&
      !usesBundledAudio &&
      melody !== workshopSunshineRefrainSlug &&
      melody !== workshopFallingMechanismSlug,
    queryFn: async () => {
      const r = await fetch(
        "/api/v1/catalog/products/" + encodeURIComponent(melody) + "/experience",
      );
      if (!r.ok) throw Error();
      return ((await r.json()) as { data: { audio: { url: string } | null } }).data.audio;
    },
  });
  const auditionUrl = usesBundledAudio
    ? workshopPreviewAudioPath
    : (selected?.auditionUrl ?? audio.data?.url);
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
  const confirmedCheckoutDraft = useRef<typeof currentDraft | null>(null);
  const attemptedDraft = useRef(currentDraft);
  const revisionConflict = useRef(false);
  const autoSave = useRef<() => void>(() => undefined);

  async function submit(
    intent: "cart" | "draft" | "save" | "gift" | WorkshopCheckout["initialPanel"] = "cart",
  ) {
    if (
      confirming.current ||
      draftLoading ||
      (!insideDesign && innerPending) ||
      (hasExterior && !outsideDesign && outerPending)
    )
      return;
    if (intent !== "draft") setStatusAtSummary(intent !== "save");
    if (
      recoveryId &&
      intent !== "draft" &&
      (!recoveryAcknowledged || !availableToBuy || !canConfirm)
    ) {
      setStatus("Verifică din nou personalizarea");
      return;
    }
    if (!account.data) {
      setNeedsAccount(true);
      setStatus("Conectează-te pentru a salva personalizarea.");
      return;
    }
    if (
      (intent === "delivery" || intent === "payment") &&
      directCheckout &&
      confirmedCheckoutDraft.current === currentDraft
    ) {
      setDirectCheckout({ ...directCheckout, initialPanel: intent });
      setCheckoutOpen(true);
      return;
    }
    confirming.current = true;
    const saveDraft = intent === "draft";
    const saveToCart = intent === "save" || intent === "cart";
    const accountId = account.data.id;
    const draftKey = workshopDraftKey(accountId);
    let cartDraftSaved = false;
    if (saveDraft) attemptedDraft.current = currentDraft;
    setNeedsAccount(false);
    setBusy(true);
    if (!saveDraft) {
      setStatus("");
      setInCart(false);
    }
    try {
      const upload = async (blob: Blob) => {
        const previous = uploadedPhotos.current.get(blob);
        if (previous) return previous;
        const r = await storefrontRequest("/api/v1/workshop/images", {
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
      if (restore && !saveDraft && !saveToCart && !originalId)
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
      };
      async function post<T>(path: string, values: object) {
        const response = await storefrontRequest(path, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(values),
        });
        const result = (await response.json()) as { data: T; error?: string };
        if (response.status === 401) setNeedsAccount(true);
        if (path === workshopDraftPath && response.status === 409) {
          revisionConflict.current = true;
        }
        if (!response.ok) throw Error(result.error);
        return result.data;
      }
      let nextRevision: number | undefined;
      if (saveDraft || (saveToCart && !recoveryId)) {
        const saved = await post<{ revision: number }>(workshopDraftPath, {
          ...payload,
          revision: revision ?? draftState?.revision ?? 0,
          ...(saveToCart
            ? {
                cartPending: true,
                ...(savedCartId.current || draftState?.cartPending ? {} : { newCartProject: true }),
              }
            : {}),
        });
        if (!isCurrentCustomer(queryClient, accountId)) return;
        nextRevision = saved.revision;
        setRevision(nextRevision);
        revisionConflict.current = false;
        attemptedDraft.current = currentDraft;
        queryClient.setQueryData<WorkshopDraft>(draftKey, (previous) => ({
          ...payload,
          revision: saved.revision,
          cartPending: saveToCart || previous?.cartPending === true,
        }));
        if (saveDraft) return;
        cartDraftSaved = true;
        const interiorComplete =
          payload.inside || payload.insideDesign || payload.insideBrief.trim().length >= 12;
        const exteriorComplete =
          !hasExterior ||
          payload.outside ||
          payload.outsideDesign ||
          payload.outsideBrief.trim().length >= 12;
        if (!interiorComplete || !exteriorComplete || (restore && !originalId)) {
          setStatus("Personalizarea a fost salvată. O poți continua din coș.");
          return;
        }
      }
      const result = await post<{
        id: string;
        slug: string;
        total: number;
        replacedId: string | null;
      }>("/api/v1/workshop/configurations", {
        ...payload,
        confirmed: true,
        draftRevision: recoveryId ? undefined : nextRevision,
        recoveryConfigurationId: recoveryId ? (savedCartId.current ?? recoveryId) : undefined,
      });
      if (!isCurrentCustomer(queryClient, accountId)) return;
      attemptedDraft.current = currentDraft;
      void queryClient.invalidateQueries({ queryKey: ["reviewer"] });
      if (intent === "gift" && onGiftConfirmed) {
        onGiftConfirmed({ id: result.id, slug: result.slug, totalBani: result.total, title: name });
      } else if (saveToCart) {
        if (!recoveryId)
          queryClient.setQueryData<WorkshopDraft>(draftKey, (previous) =>
            previous ? { ...previous, cartPending: false } : undefined,
          );
        addWorkshop(result.id, result.slug, result.total, result.replacedId);
        savedCartId.current = result.id;
        setInCart(true);
        setStatus("Personalizarea a fost adăugată în coș.");
      } else if (intent === "delivery" || intent === "payment") {
        confirmedCheckoutDraft.current = currentDraft;
        setDirectCheckout({
          configurationId: result.id,
          totalBani: result.total,
          title: name,
          initialPanel: intent,
        });
        setCheckoutOpen(true);
      }
    } catch (error) {
      if (!saveDraft) {
        const message =
          error instanceof Error ? error.message : "Configurația nu a putut fi salvată.";
        setStatus(
          cartDraftSaved ? `${message} Personalizarea rămâne disponibilă în coș.` : message,
        );
      }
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
      recoveryId ||
      onGiftConfirmed ||
      !account.data ||
      draftLoading ||
      busy ||
      checkoutOpen ||
      (!insideDesign && innerPending) ||
      (hasExterior && !outsideDesign && outerPending) ||
      attemptedDraft.current === currentDraft
    )
      return;
    const timer = window.setTimeout(() => autoSave.current(), 2200);
    return () => window.clearTimeout(timer);
  }, [
    account.data,
    recoveryId,
    onGiftConfirmed,
    draftLoading,
    busy,
    currentDraft,
    checkoutOpen,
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
    recoveryAcknowledged &&
    hydrated &&
    !busy &&
    !draftLoading &&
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
  const saveStatus = (
    <>
      {status && <p role="status">{storeText(status)}</p>}
      {needsAccount && (
        <Link to="/cont" target="_blank" rel="noopener">
          {storeText("Deschide contul într-o filă nouă")}
        </Link>
      )}
    </>
  );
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
            audioAvailable={!!auditionUrl}
            onCrank={toggleMelody}
          />
        </div>
        <div className="work-caption">
          <strong>{name}</strong>
        </div>
      </div>
      <div className="work-controls">
        {recoveryId && (
          <section className="rounded-xl border p-4 space-y-2" role="status">
            <h2>{storeText("Verifică din nou personalizarea")}</h2>
            {recoveryIssues.length > 0 && (
              <ul className="list-disc pl-5">
                {recoveryIssues.map((issue) => (
                  <li key={issue}>{formatRecoveryIssue(issue, isEnglishStore())}</li>
                ))}
              </ul>
            )}
            <label className="flex gap-2 items-start">
              <input
                type="checkbox"
                checked={recoveryAcknowledged}
                onChange={(event) => acknowledgeRecovery(event.target.checked)}
              />
              {storeText("Am verificat personalizarea și opțiunile actuale.")}
            </label>
          </section>
        )}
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
                      {recoveryId && !melody && (
                        <option value="">{storeText("Alege melodia")}</option>
                      )}
                      {options.map((m) => (
                        <option value={m.slug} key={m.slug}>
                          {storeText(m.title)}
                        </option>
                      ))}
                    </select>
                  </span>
                </label>
                {auditionUrl ? (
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
                      src={auditionUrl}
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
            choosePhoto={() => insideInput.current?.click()}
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
            fileInput={insideInput}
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
        {!onGiftConfirmed && (
          <div className="work-save-personalization">
            <button
              className="magic-button"
              type="button"
              disabled={
                busy ||
                draftLoading ||
                (!insideDesign && innerPending) ||
                (hasExterior && !outsideDesign && outerPending)
              }
              onClick={() => void submit("save")}
            >
              {storeText("Salvează Personalizarea Cutiuței")}
            </button>
            {!statusAtSummary && saveStatus}
            {inCart && <Link to="/cos">{storeText("Vezi coșul complet")}</Link>}
          </div>
        )}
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
                choosePhoto={() => outsideInput.current?.click()}
              />
            )}
            {hasExterior && (
              <PhotoEditor
                fileInput={outsideInput}
                inactive={!!outsideDesign}
                label={storeText("Fotografia de pe exterior")}
                width={p.outerWidth}
                height={p.outerDepth}
                onSelect={() => {
                  setOutsideDesign("");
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
              {storeText("Descriere")}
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
          {statusAtSummary && saveStatus}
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
          <div className="work-price">
            <span>{storeText("Subtotal")}</span>
            <strong>{money(configurationTotal)}</strong>
          </div>
          <div className="work-shipping-reference">
            <p>
              {storeText("Curier la adresă")} · {storeText("Aproximativ")} {money(2500)}
            </p>
            {shipping?.easybox && (
              <p>
                {storeText("SAMEDAY easybox")} ·{" "}
                {lockerReference == null
                  ? storeText("Tarif după alegerea lockerului")
                  : `${storeText("Aproximativ")} ${money(lockerReference)}`}
              </p>
            )}
            <p>
              {storeText("FANbox")} · {storeText("Verifică opțiunile și termenul la checkout.")}
            </p>
            <p>{storeText("Tariful final apare după alegerea livrării.")}</p>
          </div>
          {availableToBuy && onGiftConfirmed ? (
            <button
              type="button"
              className="magic-button"
              disabled={!canConfirm}
              onClick={() => void submit("gift")}
            >
              {storeText("Confirmă cutiuța pentru cadou")}
            </button>
          ) : availableToBuy ? (
            <>
              <div className="work-checkout-actions" aria-label={storeText("Comandă din atelier")}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  disabled={!canConfirm}
                  onClick={(event) => {
                    checkoutTrigger.current = event.currentTarget;
                    void submit("delivery");
                  }}
                >
                  <Truck size={19} aria-hidden />
                  <span>{storeText("Livrare")}</span>
                  <ChevronRight size={16} aria-hidden />
                </button>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  disabled={!canConfirm}
                  onClick={(event) => {
                    checkoutTrigger.current = event.currentTarget;
                    void submit("payment");
                  }}
                >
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
          <InlineCheckout
            key={directCheckout.configurationId}
            workshop={{
              ...directCheckout,
              open: checkoutOpen,
              onClose: closeDirectCheckout,
              onRestoreFocus: restoreCheckoutFocus,
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

export type GiftWorkshopSelection = { id: string; slug: string; totalBani: number; title: string };
/** The gift wizard uses exactly the same editor, upload and confirmed configuration API. */
export function GiftWorkshopConfigurator({
  onConfirmed,
}: {
  onConfirmed: (config: GiftWorkshopSelection) => void;
}) {
  const { products } = useShop();
  const [selected, select] = useState("kitten");
  const query = useQuery({
    queryKey: ["workshop-catalog"],
    queryFn: async () => {
      const response = await fetch("/api/v1/workshop");
      if (!response.ok) throw Error();
      return ((await response.json()) as { data: WorkshopCatalog }).data;
    },
  });
  const shipping = useQuery({
    queryKey: ["public-shipping-policy"],
    queryFn: () => getPublicShippingPolicy(),
    staleTime: 30000,
  });
  const body =
    query.data?.bodies.find((item) => item.slug === selected) ??
    query.data?.bodies.find((item) => ["kitten", "sunshine"].includes(item.slug));
  return (
    <div className="workshop gift-workshop">
      <link rel="stylesheet" href={workshopStyles} />
      {query.data && body ? (
        <Editor
          body={body}
          data={query.data}
          shipping={shipping.data ?? null}
          select={select}
          photo={
            products.find((product) => product.id === body.slug)?.image ??
            "/brand/music-box-universal.webp"
          }
          draft={null}
          draftState={null}
          draftLoading={false}
          onGiftConfirmed={onConfirmed}
        />
      ) : (
        <p role="status">
          {storeText(
            query.isPending
              ? "Se deschide atelierul…"
              : "Catalogul atelierului este momentan indisponibil.",
          )}
          {!query.isPending && (
            <button type="button" onClick={() => void query.refetch()}>
              {storeText("Reîncearcă")}
            </button>
          )}
        </p>
      )}
    </div>
  );
}
