import { useMemo, useState } from "react";
import { Check, Copy, Heart, PenLine, RefreshCw, Sparkles, Share2 } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import {
  cleanInput,
  composeMessage,
  filterMessages,
  generateOriginalMessage,
  INPUT_LIMITS,
  type MessageFilters,
} from "../message-engine";
import {
  customKey,
  readFavorites,
  saveFavorites,
  sendTransfer,
  toggleFavorite,
} from "../local-store";
import type { MagicMessage } from "../corpus/types";
import {
  OCCASIONS,
  RECIPIENTS,
  TONES,
  LENGTHS,
  options,
  type Occasion,
  type Recipient,
  type Tone,
  type Length,
} from "../taxonomy";
import { canNativeShare, copyText, shareText, whatsappShareUrl } from "../share";
import { useMagicLang } from "./useMagicLang";
export function MessageComposer({
  corpus,
  filters,
  initialText,
  productSlug,
  onFavorite,
}: {
  corpus: MagicMessage[];
  filters: MessageFilters;
  initialText?: string;
  productSlug?: string;
  onFavorite: () => void;
}) {
  const { lang, tr } = useMagicLang(),
    navigate = useNavigate();
  const [recipient, setRecipient] = useState<Recipient>(filters.recipient || "any"),
    [occasion, setOccasion] = useState<Occasion | "">(filters.occasion || ""),
    [tone, setTone] = useState<Tone | "">(filters.tone || ""),
    [length, setLength] = useState<Length | "">(filters.length || ""),
    [name, setName] = useState(""),
    [signature, setSignature] = useState(""),
    [variant, setVariant] = useState(0),
    [template, setTemplate] = useState(initialText || ""),
    [edited, setEdited] = useState<string | null>(null),
    [copied, setCopied] = useState(false);
  const pool = useMemo(
    () =>
      filterMessages(
        corpus,
        {
          recipient,
          occasion,
          tone,
          length,
          style: filters.style,
          season: filters.season,
          q: filters.q,
        },
        lang,
      ),
    [corpus, recipient, occasion, tone, length, filters.style, filters.season, filters.q, lang],
  );
  const selected = pool.length ? pool[variant % pool.length] : null;
  const generated = generateOriginalMessage({ recipient, occasion, tone, length }, lang, variant);
  const base = template || selected?.[lang] || generated;
  const text =
    edited ??
    composeMessage(base, { name, signature, tone: tone || selected?.tone || "warm" }, lang);
  function update<T>(setter: (v: T) => void, value: T) {
    setter(value);
    setTemplate("");
    setVariant(0);
    setEdited(null);
    setCopied(false);
  }
  const personalized = (setter: (v: string) => void, value: string) => {
    setter(value);
    setEdited(null);
    setCopied(false);
  };
  return (
    <section className="mgx-glass mgx-panel mgx-composer" id="magic-message-composer">
      <div className="mgx-two">
        <div className="mgx-stack">
          <h2 className="mgx-h2">{tr("Creează mesajul tău", "Compose your message")}</h2>
          <p className="mgx-muted">
            {tr(
              "Alegem întâi un mesaj din bibliotecă. Când nu există o potrivire, compunem pe loc o urare din expresii originale.",
              "We look for a message in the library first. If none matches, we compose a wish from original phrases.",
            )}
          </p>
          <div className="mgx-grid">
            <label className="mgx-field">
              <span>{tr("Pentru cine", "For whom")}</span>
              <select
                value={recipient}
                onChange={(e) => update(setRecipient, e.target.value as Recipient)}
              >
                {options(RECIPIENTS, lang).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="mgx-field">
              <span>{tr("Ocazia", "Occasion")}</span>
              <select
                value={occasion}
                onChange={(e) => update(setOccasion, e.target.value as Occasion | "")}
              >
                <option value="">{tr("Fără o ocazie anume", "Just because")}</option>
                {options(OCCASIONS, lang).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="mgx-field">
              <span>{tr("Ton", "Tone")}</span>
              <select value={tone} onChange={(e) => update(setTone, e.target.value as Tone | "")}>
                <option value="">{tr("Oricare", "Any")}</option>
                {options(TONES, lang).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="mgx-field">
              <span>{tr("Lungime", "Length")}</span>
              <select
                value={length}
                onChange={(e) => update(setLength, e.target.value as Length | "")}
              >
                <option value="">{tr("Oricare", "Any")}</option>
                {options(LENGTHS, lang).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="mgx-field">
              <span>{tr("Prenume (opțional)", "First name (optional)")}</span>
              <input
                value={name}
                maxLength={INPUT_LIMITS.name}
                onChange={(e) =>
                  personalized(setName, cleanInput(e.target.value, INPUT_LIMITS.name))
                }
              />
            </label>
            <label className="mgx-field">
              <span>{tr("Semnătură (opțional)", "Signature (optional)")}</span>
              <input
                value={signature}
                maxLength={INPUT_LIMITS.signature}
                onChange={(e) =>
                  personalized(setSignature, cleanInput(e.target.value, INPUT_LIMITS.signature))
                }
              />
            </label>
          </div>
          <button
            type="button"
            className="mgx-btn mgx-btn--gold"
            onClick={() => {
              setTemplate("");
              setVariant((v) => v + 1);
              setEdited(null);
              setCopied(false);
            }}
          >
            <RefreshCw aria-hidden />
            {tr("Altă variantă", "Another version")}
          </button>
        </div>
        <div className="mgx-note mgx-note--composer">
          <p className="mgx-note__tags">
            <Sparkles size={16} />
            {template || selected
              ? tr("Mesaj din bibliotecă", "Library message")
              : tr("Mesaj compus pentru alegerile tale", "Message composed for your choices")}
          </p>
          <label className="mgx-field">
            <span>{tr("Editează mesajul", "Edit your message")}</span>
            <textarea
              rows={7}
              value={text}
              maxLength={INPUT_LIMITS.message + 100}
              onChange={(e) => {
                setEdited(cleanInput(e.target.value, INPUT_LIMITS.message + 100));
                setCopied(false);
              }}
            />
          </label>
          <div className="mgx-note__actions">
            <button
              className="mgx-btn mgx-btn--small mgx-btn--ink"
              type="button"
              onClick={async () => setCopied(await copyText(text))}
            >
              {copied ? <Check /> : <Copy />}
              {copied ? tr("Copiat", "Copied") : tr("Copiază", "Copy")}
            </button>
            <button
              type="button"
              className="mgx-btn mgx-btn--small mgx-btn--ink"
              onClick={() => {
                saveFavorites(toggleFavorite(readFavorites(), { key: customKey(text), text }));
                onFavorite();
              }}
            >
              <Heart />
              {tr("Preferate", "Favourites")}
            </button>
            <button
              type="button"
              className="mgx-btn mgx-btn--small mgx-btn--ink"
              onClick={() => {
                if (canNativeShare()) void shareText(text);
                else window.open(whatsappShareUrl(text), "_blank", "noopener,noreferrer");
              }}
            >
              <Share2 />
              {tr("Distribuie", "Share")}
            </button>
            <button
              type="button"
              className="mgx-btn mgx-btn--small mgx-btn--ink"
              onClick={() => {
                sendTransfer({ text, recipient, occasion, productSlug });
                void navigate({ to: "/felicitari-personalizate" });
              }}
            >
              <PenLine />
              {tr("Pe felicitare", "On a card")}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
