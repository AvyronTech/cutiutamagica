import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Baby,
  BookHeart,
  Briefcase,
  Cake,
  Check,
  Compass,
  Flower2,
  Ghost,
  Heart,
  HeartHandshake,
  Mail,
  PenLine,
  RotateCcw,
  Save,
  Share2,
  Smile,
  Sparkles,
  Swords,
  TreePine,
  Users,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { storeText } from "@/i18n/storefront";
import { MelodySample } from "@/components/site/MelodySample";
import { localProductPhoto } from "@/lib/catalog-products";
import { trackGrowthEvent } from "@/lib/growth-events";
import { stableProductImageSource } from "@/lib/product-image-source";
import { productLink, productPath } from "@/lib/product-url";
import { languagePair } from "@/lib/store-languages";
import { useDisplayMoney } from "@/store/store-preferences-context";
import {
  budgetOptions,
  hasPreference,
  recommendGifts,
  type GiftAnswers,
  type GiftMatch,
  type GiftOccasion,
  type GiftProduct,
  type GiftRecipient,
  type GiftTheme,
} from "../gift-engine";
import { GIFT_KEY, readJson, sendTransfer, takeTransfer, writeJson } from "../local-store";
import { canNativeShare, copyText, shareText } from "../share";
import { MagicShell } from "./MagicShell";
import { useMagicLang } from "./useMagicLang";
import { useFlash } from "./useFlash";

type Option<T extends string> = { value: T; ro: string; en: string; Icon: LucideIcon };

const recipients: Option<GiftRecipient>[] = [
  { value: "partner", ro: "Persoana iubită", en: "My partner", Icon: Heart },
  { value: "mama", ro: "Mama", en: "Mum", Icon: Flower2 },
  { value: "tata", ro: "Tata", en: "Dad", Icon: HeartHandshake },
  { value: "child", ro: "Un copil", en: "A child", Icon: Baby },
  { value: "friend", ro: "Un prieten", en: "A friend", Icon: Smile },
  { value: "sibling", ro: "Frate sau soră", en: "Brother or sister", Icon: Users },
  { value: "grand", ro: "Bunici", en: "Grandparents", Icon: BookHeart },
  { value: "colleague", ro: "Un coleg", en: "A colleague", Icon: Briefcase },
];
const occasions: Option<GiftOccasion>[] = [
  { value: "birthday", ro: "Zi de naștere", en: "Birthday", Icon: Cake },
  { value: "christmas", ro: "Crăciun", en: "Christmas", Icon: TreePine },
  { value: "love", ro: "Dragoste, aniversare", en: "Love, anniversary", Icon: Heart },
  { value: "women", ro: "8 Martie, Ziua Mamei", en: "Women's or Mother's Day", Icon: Flower2 },
  { value: "thanks", ro: "Mulțumire", en: "Thank you", Icon: HeartHandshake },
  { value: "halloween", ro: "Halloween", en: "Halloween", Icon: Ghost },
];
const themes: Option<GiftTheme>[] = [
  { value: "fantasy", ro: "Filme și lumi fantastice", en: "Films and fantasy worlds", Icon: Wand2 },
  { value: "adventure", ro: "Aventură", en: "Adventure", Icon: Compass },
  { value: "tender", ro: "Emoție și tandrețe", en: "Emotion and tenderness", Icon: Sparkles },
  { value: "fairytale", ro: "Poveste și joacă", en: "Fairytale and play", Icon: Swords },
];

type StepKey = "recipient" | "occasion" | "theme" | "budget";
type Saved = { answers: GiftAnswers; slug: string };
function parseSaved(raw: unknown): Saved | null {
  if (!raw || typeof raw !== "object") return null;
  const { answers, slug } = raw as { answers?: unknown; slug?: unknown };
  if (typeof slug !== "string" || !/^[a-z0-9-]{1,64}$/.test(slug)) return null;
  const a = (answers ?? {}) as Record<string, unknown>;
  const out: GiftAnswers = {};
  if (recipients.some((o) => o.value === a["recipient"]))
    out.recipient = a["recipient"] as GiftRecipient;
  if (occasions.some((o) => o.value === a["occasion"]))
    out.occasion = a["occasion"] as GiftOccasion;
  if (themes.some((o) => o.value === a["theme"])) out.theme = a["theme"] as GiftTheme;
  if (typeof a["budget"] === "number" && Number.isFinite(a["budget"])) out.budget = a["budget"];
  return { answers: out, slug };
}

export function GiftPage({
  catalog,
  promotion,
}: {
  catalog: readonly GiftProduct[];
  promotion: { unitPrice: number; minQuantity: number } | null;
}) {
  const { lang, english, tr } = useMagicLang();
  const money = useDisplayMoney();
  const navigate = useNavigate();
  const budgets = useMemo(() => budgetOptions(catalog), [catalog]);
  const stepKeys = useMemo<StepKey[]>(
    () =>
      budgets.length
        ? ["recipient", "occasion", "theme", "budget"]
        : ["recipient", "occasion", "theme"],
    [budgets.length],
  );
  const [answers, setAnswers] = useState<GiftAnswers>({});
  const [step, setStep] = useState(0);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [nativeShare, setNativeShare] = useState(false);
  const [flashed, flash] = useFlash();
  const done = step >= stepKeys.length;
  const result = useMemo(() => recommendGifts(catalog, answers), [catalog, answers]);

  useEffect(() => {
    setSaved(parseSaved(readJson(GIFT_KEY)));
    setNativeShare(canNativeShare());
    const incoming = takeTransfer();
    if (incoming) {
      const next: GiftAnswers = {};
      if (recipients.some((o) => o.value === incoming.recipient))
        next.recipient = incoming.recipient as GiftRecipient;
      if (occasions.some((o) => o.value === incoming.occasion))
        next.occasion = incoming.occasion as GiftOccasion;
      if (Object.keys(next).length) setAnswers(next);
    }
  }, []);
  useEffect(() => {
    if (done && result.main)
      trackGrowthEvent("gift_finder_completed", {
        productSlug: result.main.product.slug,
        once: "magic_gift_completed",
        properties: { source: "magic_gift_finder" },
      });
  }, [done, result.main]);

  const recordStart = () => {
    trackGrowthEvent("gift_finder_started", {
      once: "magic_gift_started",
      properties: { source: "magic_gift_finder" },
    });
  };
  const answer = (patch: Partial<GiftAnswers>) => {
    recordStart();
    setAnswers((current) => ({ ...current, ...patch }));
    setStep((current) => current + 1);
  };
  const skip = () => {
    recordStart();
    const key = stepKeys[step];
    if (key)
      setAnswers((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    setStep((current) => current + 1);
  };
  const reset = () => {
    setAnswers({});
    setStep(0);
  };
  const text = <T extends string>(list: Option<T>[], value: T | undefined) => {
    const option = list.find((o) => o.value === value);
    return option ? (english ? option.en : option.ro) : "";
  };
  const reasonText = (reason: GiftMatch["reasons"][number]) =>
    reason === "theme"
      ? tr(
          `Se potrivește cu tema aleasă: ${text(themes, answers.theme)}.`,
          `Fits the theme you chose: ${text(themes, answers.theme)}.`,
        )
      : reason === "recipient"
        ? tr(
            `Un model potrivit pentru: ${text(recipients, answers.recipient)}.`,
            `A model that suits: ${text(recipients, answers.recipient)}.`,
          )
        : tr(
            `Potrivită pentru ocazia: ${text(occasions, answers.occasion)}.`,
            `Right for the occasion: ${text(occasions, answers.occasion)}.`,
          );
  const photo = (product: GiftProduct) =>
    stableProductImageSource(
      product.imageUrl || localProductPhoto(product.slug) || "/icon-512.png",
    );
  const availability = (product: GiftProduct) =>
    product.availability === "available"
      ? tr("Disponibilă", "Available")
      : tr("În curând", "Coming soon");
  const shareMessage = (product: GiftProduct) => {
    const path = productPath(product.slug);
    const url = window.location.origin + (english ? (languagePair(path)?.en ?? path) : path);
    return `${product.name} · ${url}`;
  };

  const questions = {
    recipient: {
      title: tr("Pentru cine cauți un dar?", "Who is the gift for?"),
      body: recipients.map((o) => ({
        ...o,
        selected: answers.recipient === o.value,
        pick: () => answer({ recipient: o.value }),
      })),
    },
    occasion: {
      title: tr("Cu ce ocazie?", "What is the occasion?"),
      body: occasions.map((o) => ({
        ...o,
        selected: answers.occasion === o.value,
        pick: () => answer({ occasion: o.value }),
      })),
    },
    theme: {
      title: tr("Ce i-ar plăcea mai mult?", "What would they enjoy most?"),
      body: themes.map((o) => ({
        ...o,
        selected: answers.theme === o.value,
        pick: () => answer({ theme: o.value }),
      })),
    },
  } as const;
  const current = stepKeys[step];

  return (
    <MagicShell tool="gifts">
      {!done && current ? (
        <section className="mgx-glass mgx-panel mgx-quiz" aria-live="polite">
          <div className="mgx-progress">
            <span>
              {tr(
                `Pasul ${step + 1} din ${stepKeys.length}`,
                `Step ${step + 1} of ${stepKeys.length}`,
              )}
            </span>
            <ol aria-hidden>
              {stepKeys.map((key, index) => (
                <li
                  key={key}
                  data-state={index < step ? "done" : index === step ? "current" : "todo"}
                />
              ))}
            </ol>
          </div>
          <div className="mgx-step" key={current}>
            {current === "budget" ? (
              <>
                <h2 className="mgx-h2">
                  {tr("Ce buget ai în minte?", "What budget do you have in mind?")}
                </h2>
                <p className="mgx-muted">
                  {tr(
                    "Pragurile sunt prețurile cutiuțelor din colecție.",
                    "The steps are the prices of the music boxes in the collection.",
                  )}
                </p>
                <div className="mgx-options">
                  {budgets.map((price) => (
                    <button
                      key={price}
                      type="button"
                      className="mgx-option"
                      aria-pressed={answers.budget === price}
                      onClick={() => answer({ budget: price })}
                    >
                      {tr("Până la", "Up to")} {money(Math.round(price * 100))}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <h2 className="mgx-h2">{questions[current].title}</h2>
                <div className="mgx-options">
                  {questions[current].body.map(({ value, ro, en, Icon, selected, pick }) => (
                    <button
                      key={value}
                      type="button"
                      className="mgx-option"
                      aria-pressed={selected}
                      onClick={pick}
                    >
                      <Icon aria-hidden />
                      {english ? en : ro}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="mgx-quiz__nav">
            <button
              type="button"
              className="mgx-btn"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ArrowLeft aria-hidden />
              {tr("Înapoi", "Back")}
            </button>
            <button type="button" className="mgx-btn" onClick={skip}>
              {tr("Omite întrebarea", "Skip this question")}
              <ArrowRight aria-hidden />
            </button>
          </div>
          {saved && step === 0 && (
            <p className="mgx-muted" style={{ marginTop: "1rem" }}>
              {tr(
                "Ai o recomandare salvată pe acest dispozitiv. ",
                "You have a recommendation saved on this device. ",
              )}
              <button
                type="button"
                className="mgx-link"
                onClick={() => {
                  recordStart();
                  setAnswers(saved.answers);
                  setStep(stepKeys.length);
                }}
              >
                {tr("Redeschide", "Reopen")}
              </button>
              {" · "}
              <button
                type="button"
                className="mgx-link"
                onClick={() => {
                  writeJson(GIFT_KEY, null);
                  setSaved(null);
                }}
              >
                {tr("Șterge", "Delete")}
              </button>
            </p>
          )}
        </section>
      ) : (
        <section className="mgx-result" aria-live="polite">
          {result.main ? (
            <>
              <article className="mgx-glass mgx-product">
                <div className="mgx-product__photo">
                  <img
                    src={photo(result.main.product)}
                    alt={result.main.product.name}
                    width={640}
                    height={640}
                    decoding="async"
                  />
                </div>
                <div>
                  <p className="mgx-eyebrow" style={{ margin: 0 }}>
                    {tr("Recomandarea noastră", "Our recommendation")}
                  </p>
                  <h2>{storeText(result.main.product.name)}</h2>
                  {result.main.product.tagline && (
                    <p className="mgx-muted">{storeText(result.main.product.tagline)}</p>
                  )}
                  <p className="mgx-product__price">
                    {money(Math.round((result.main.product.price ?? 0) * 100))}
                    <small>{availability(result.main.product)}</small>
                  </p>
                  <h3 className="mgx-h3">{tr("De ce această cutiuță", "Why this music box")}</h3>
                  <ul className="mgx-reasons">
                    {result.main.reasons.map((reason) => (
                      <li key={reason}>
                        <Check aria-hidden />
                        {reasonText(reason)}
                      </li>
                    ))}
                  </ul>
                  {result.main.product.melody && (
                    <p style={{ margin: "0.75rem 0" }}>
                      <MelodySample
                        slug={result.main.product.slug}
                        melody={result.main.product.melody}
                      />
                    </p>
                  )}
                  {promotion && (
                    <p className="mgx-muted">
                      {tr(
                        `De la ${promotion.minQuantity} cutiuțe în coș: ${money(Math.round(promotion.unitPrice * 100))} bucata.`,
                        `From ${promotion.minQuantity} music boxes in the basket: ${money(Math.round(promotion.unitPrice * 100))} each.`,
                      )}
                    </p>
                  )}
                  <div className="mgx-row" style={{ marginTop: "1rem" }}>
                    <Link
                      {...productLink(result.main.product.slug)}
                      className="mgx-btn mgx-btn--gold"
                    >
                      {tr("Vezi cutiuța", "See the music box")}
                      <ArrowRight aria-hidden />
                    </Link>
                    <button
                      type="button"
                      className="mgx-btn"
                      onClick={() => {
                        sendTransfer({
                          productSlug: result.main?.product.slug,
                          ...(answers.recipient ? { recipient: answers.recipient } : {}),
                          ...(answers.occasion && answers.occasion !== "halloween"
                            ? { occasion: answers.occasion }
                            : {}),
                        });
                        void navigate({ to: "/mesaje-si-urari" });
                      }}
                    >
                      <Mail aria-hidden />
                      {tr("Scrie o dedicație", "Write a dedication")}
                    </button>
                    <button
                      className="mgx-btn"
                      type="button"
                      onClick={() => {
                        sendTransfer({
                          productSlug: result.main?.product.slug,
                          recipient: answers.recipient,
                          occasion: answers.occasion,
                        });
                        void navigate({ to: "/felicitari-personalizate" });
                      }}
                    >
                      <PenLine aria-hidden />
                      {tr("Creează o felicitare", "Create a greeting card")}
                    </button>
                  </div>
                </div>
              </article>
              {result.alternatives.length > 0 && (
                <div>
                  <h2 className="mgx-h2">{tr("Se mai potrivesc", "Also a good fit")}</h2>
                  <div className="mgx-alts">
                    {result.alternatives.map(({ product, reasons }) => (
                      <article key={product.slug} className="mgx-glass mgx-alt">
                        <div className="mgx-product__photo">
                          <img
                            src={photo(product)}
                            alt=""
                            width={160}
                            height={160}
                            loading="lazy"
                            decoding="async"
                          />
                        </div>
                        <div>
                          <h3>{storeText(product.name)}</h3>
                          <p>
                            {money(Math.round((product.price ?? 0) * 100))} ·{" "}
                            {availability(product)}
                          </p>
                          <p>{reasons.map(reasonText).join(" ")}</p>
                          <Link {...productLink(product.slug)} className="mgx-link">
                            {tr("Vezi cutiuța", "See the music box")}
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="mgx-glass mgx-empty">
              <h2 className="mgx-h2">
                {hasPreference(answers)
                  ? tr(
                      "Nu avem acum o cutiuță care să se potrivească acestor alegeri",
                      "We have no music box right now that fits these choices",
                    )
                  : tr("Avem nevoie de cel puțin un răspuns", "We need at least one answer")}
              </h2>
              <p className="mgx-muted">
                {hasPreference(answers)
                  ? result.overBudget > 0
                    ? tr(
                        "Încearcă un buget mai mare sau schimbă un răspuns.",
                        "Try a higher budget or change an answer.",
                      )
                    : tr(
                        "Schimbă un răspuns sau răsfoiește toată colecția.",
                        "Change an answer or browse the whole collection.",
                      )
                  : tr(
                      "Spune-ne măcar pentru cine este darul sau ce i-ar plăcea.",
                      "Tell us at least who the gift is for or what they would enjoy.",
                    )}
              </p>
              <Link to="/produse" className="mgx-btn mgx-btn--gold" style={{ marginTop: "1rem" }}>
                {tr("Vezi toată colecția", "See the whole collection")}
              </Link>
            </div>
          )}
          <div className="mgx-row" style={{ justifyContent: "center" }}>
            <button type="button" className="mgx-btn" onClick={() => setStep(0)}>
              <ArrowLeft aria-hidden />
              {tr("Schimbă răspunsurile", "Change answers")}
            </button>
            <button type="button" className="mgx-btn" onClick={reset}>
              <RotateCcw aria-hidden />
              {tr("Ia-o de la capăt", "Start over")}
            </button>
            {result.main && (
              <>
                <button
                  type="button"
                  className="mgx-btn"
                  onClick={() => {
                    const value = { answers, slug: result.main!.product.slug };
                    if (writeJson(GIFT_KEY, value)) {
                      setSaved(value);
                      flash("save");
                    }
                  }}
                >
                  {flashed === "save" ? <Check aria-hidden /> : <Save aria-hidden />}
                  {flashed === "save"
                    ? tr("Salvat aici", "Saved here")
                    : tr("Salvează recomandarea", "Save the recommendation")}
                </button>
                <button
                  type="button"
                  className="mgx-btn"
                  onClick={async () => {
                    const message = shareMessage(result.main!.product);
                    if (nativeShare) await shareText(message);
                    else if (await copyText(message)) flash("share");
                  }}
                >
                  {flashed === "share" ? <Check aria-hidden /> : <Share2 aria-hidden />}
                  {flashed === "share"
                    ? tr("Link copiat", "Link copied")
                    : tr("Distribuie", "Share")}
                </button>
              </>
            )}
          </div>
        </section>
      )}
    </MagicShell>
  );
}
