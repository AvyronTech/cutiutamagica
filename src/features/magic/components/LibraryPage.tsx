import { trackGrowthEvent } from "@/lib/growth-events";
import { useNavigate } from "@tanstack/react-router";
import {
  Check,
  Copy,
  Heart,
  Mail,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { coreMessages } from "../corpus/core";
import { loadFullCorpus } from "../corpus/load";
import type { MagicMessage } from "../corpus/types";
import {
  readFavorites,
  saveFavorites,
  sendTransfer,
  takeTransfer,
  toggleFavorite,
  type Favorite,
} from "../local-store";
import {
  cleanInput,
  filterMessages,
  INPUT_LIMITS,
  sortMessages,
  type MessageFilters,
  type MessageSort,
} from "../message-engine";
import { canNativeShare, copyText, shareText, whatsappShareUrl } from "../share";
import {
  LENGTHS,
  OCCASIONS,
  RECIPIENTS,
  SEASONS,
  STYLES,
  TONES,
  label,
  options,
} from "../taxonomy";
import { MessageComposer } from "./MessagePage";
import { MagicShell } from "./MagicShell";
import { useMagicLang } from "./useMagicLang";
import { useFlash } from "./useFlash";

const PAGE = 12;
const emptyFilters: MessageFilters = {
  q: "",
  recipient: "",
  occasion: "",
  tone: "",
  style: "",
  length: "",
  season: "",
};

type Row = { key: string; text: string; message?: MagicMessage };

function scrollToLibrarySection(id: string) {
  requestAnimationFrame(() => {
    document.getElementById(id)?.scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  });
}

export function LibraryPage() {
  const { lang, tr } = useMagicLang();
  const navigate = useNavigate();
  const [corpus, setCorpus] = useState<MagicMessage[]>(coreMessages);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "failed">("loading");
  const [composer, setComposer] = useState<{ text?: string; key: number } | null>(null);
  const [productSlug, setProductSlug] = useState<string | undefined>();
  const [filters, setFilters] = useState<MessageFilters>(emptyFilters);
  const [sort, setSort] = useState<MessageSort>("relevance");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [visible, setVisible] = useState(PAGE);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [nativeShare, setNativeShare] = useState(false);
  const [flashed, flash] = useFlash();
  const deferred = useDeferredValue(filters);

  const load = () => {
    setLoadState("loading");
    loadFullCorpus().then(
      (all) => {
        setCorpus(all);
        setLoadState("ready");
      },
      () => setLoadState("failed"),
    );
  };
  useEffect(() => {
    load();
    setFavorites(readFavorites());
    setNativeShare(canNativeShare());
    const incoming = takeTransfer();
    if (incoming) {
      setProductSlug(incoming.productSlug);
      setFilters({
        ...emptyFilters,
        ...(incoming.recipient && incoming.recipient in RECIPIENTS
          ? { recipient: incoming.recipient as MessageFilters["recipient"] }
          : {}),
        ...(incoming.occasion && incoming.occasion in OCCASIONS
          ? { occasion: incoming.occasion as MessageFilters["occasion"] }
          : {}),
      });
      setComposer({ text: incoming.text, key: Date.now() });
    }
    // Run once after hydration: the stored list and the rest of the library are browser-only.
  }, []);

  const favoriteKeys = useMemo(() => new Set(favorites.map((f) => f.key)), [favorites]);
  const rows = useMemo<Row[]>(() => {
    const matches = sortMessages(
      filterMessages(corpus, deferred, lang),
      sort,
      lang,
      deferred.recipient,
    );
    if (!onlyFavorites)
      return matches.map((message) => ({ key: message.id, text: message[lang], message }));
    const byId = new Map(matches.map((m) => [m.id, m]));
    const out: Row[] = [];
    for (const favorite of favorites) {
      const message = byId.get(favorite.key);
      if (message) out.push({ key: message.id, text: message[lang], message });
      else if (favorite.text) out.push({ key: favorite.key, text: favorite.text });
    }
    return out;
  }, [corpus, deferred, favorites, lang, onlyFavorites, sort]);

  const set = (patch: Partial<MessageFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setVisible(PAGE);
  };
  const activeFilters = Object.values(filters).filter(Boolean).length;
  const activeCategories = Object.entries(filters).filter(
    ([name, value]) => name !== "q" && value,
  ).length;
  const updateFavorites = (next: Favorite[]) => {
    setFavorites(next);
    saveFavorites(next);
  };
  const go = (to: "composer" | "/felicitari-personalizate", row: Row) => {
    if (to === "composer") {
      trackGrowthEvent("message_compose");
      if (row.message)
        setFilters({
          ...emptyFilters,
          recipient: row.message.recipient,
          occasion: row.message.occasion,
          tone: row.message.tone,
          length: row.message.length,
        });
      setComposer({ text: row.text, key: Date.now() });
      scrollToLibrarySection("magic-message-composer");
      return;
    }
    trackGrowthEvent("message_to_card");
    sendTransfer({
      text: row.text,
      productSlug,
      ...(row.message ? { recipient: row.message.recipient, occasion: row.message.occasion } : {}),
    });
    void navigate({ to });
  };

  const select = (
    name: keyof MessageFilters,
    text: string,
    group: Parameters<typeof options>[0],
  ) => (
    <label className="mgx-field">
      <span>{text}</span>
      <select
        value={filters[name] ?? ""}
        onChange={(event) => set({ [name]: event.target.value } as Partial<MessageFilters>)}
      >
        <option value="">{tr("Toate", "All")}</option>
        {options(group, lang).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <MagicShell tool="library">
      <form
        className="mgx-glass mgx-panel mgx-library-panel"
        role="search"
        aria-label={tr("Caută în bibliotecă", "Search the library")}
        onSubmit={(event) => {
          event.preventDefault();
          if (activeFilters) trackGrowthEvent("message_search");
          setVisible(PAGE);
          scrollToLibrarySection("magic-message-results");
        }}
      >
        <div className="mgx-library-search">
          <div className="mgx-search">
            <Search aria-hidden />
            <input
              type="search"
              value={filters.q ?? ""}
              maxLength={INPUT_LIMITS.search}
              onChange={(event) => set({ q: cleanInput(event.target.value, INPUT_LIMITS.search) })}
              placeholder={tr("Mamă, dor, aniversare…", "Mum, love, birthday…")}
              aria-label={tr("Caută în mesaje", "Search messages")}
            />
          </div>
          <button type="submit" className="mgx-btn mgx-btn--small mgx-library-search__submit">
            <Search aria-hidden />
            {tr("Caută", "Search")}
          </button>
        </div>
        <div className="mgx-library-toolbar">
          <button
            type="button"
            className="mgx-btn mgx-btn--small mgx-library-favorites"
            aria-pressed={onlyFavorites}
            onClick={() => {
              setOnlyFavorites((value) => !value);
              setVisible(PAGE);
            }}
          >
            <Heart aria-hidden />
            <span>
              {tr("Preferatele mele", "My favourites")} ({favorites.length})
            </span>
          </button>
          <button
            type="button"
            className="mgx-btn mgx-btn--gold mgx-library-compose"
            onClick={() => {
              trackGrowthEvent("message_compose");
              setComposer({ key: Date.now() });
              scrollToLibrarySection("magic-message-composer");
            }}
          >
            <Sparkles aria-hidden />
            <span>{tr("Creează un mesaj", "Compose a message")}</span>
          </button>
          <button
            type="button"
            className="mgx-btn mgx-btn--small mgx-filters__toggle"
            aria-expanded={filtersOpen}
            aria-controls="magic-library-filters"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <SlidersHorizontal aria-hidden />
            <span>
              {tr("Filtre", "Filters")}
              {activeCategories > 0 && ` (${activeCategories})`}
            </span>
          </button>
        </div>
        <div id="magic-library-filters" className="mgx-filters" hidden={!filtersOpen}>
          <div className="mgx-grid">
            {select("occasion", tr("Ocazie", "Occasion"), OCCASIONS)}
            {select("recipient", tr("Pentru cine", "For whom"), RECIPIENTS)}
            {select("tone", tr("Ton", "Tone"), TONES)}
            {select("style", tr("Stil", "Style"), STYLES)}
            {select("length", tr("Lungime", "Length"), LENGTHS)}
            {select("season", tr("Sezon", "Season"), SEASONS)}
          </div>
        </div>
        {(activeFilters > 0 || (onlyFavorites && favorites.length > 0)) && (
          <div className="mgx-library-reset">
            {activeFilters > 0 && (
              <button
                type="button"
                className="mgx-btn mgx-btn--small mgx-library-reset__button"
                onClick={() => set(emptyFilters)}
              >
                {tr("Șterge filtrele", "Clear filters")}
              </button>
            )}
            {onlyFavorites && favorites.length > 0 && (
              <button
                type="button"
                className="mgx-btn mgx-btn--small mgx-library-reset__button"
                onClick={() => {
                  if (
                    window.confirm(
                      tr(
                        "Ștergi toate mesajele preferate de pe acest dispozitiv?",
                        "Delete all favourite messages from this device?",
                      ),
                    )
                  )
                    updateFavorites([]);
                }}
              >
                <Trash2 aria-hidden />
                {tr("Șterge preferatele", "Delete favourites")}
              </button>
            )}
          </div>
        )}
      </form>

      <div id="magic-message-results" className="mgx-library-results">
        {(composer || (!onlyFavorites && rows.length === 0 && loadState === "ready")) && (
          <MessageComposer
            key={composer?.key ?? JSON.stringify(deferred)}
            corpus={corpus}
            filters={deferred}
            initialText={composer?.text}
            productSlug={productSlug}
            onFavorite={() => setFavorites(readFavorites())}
          />
        )}
        <div className="mgx-bar">
          <p role="status">
            <strong>{rows.length}</strong>{" "}
            {rows.length === 1 ? tr("mesaj", "message") : tr("mesaje", "messages")}
            {loadState === "loading" &&
              ` · ${tr("se încarcă restul bibliotecii…", "loading the rest of the library…")}`}
            {loadState === "failed" && (
              <>
                {" · "}
                {tr(
                  "restul bibliotecii nu s-a încărcat.",
                  "the rest of the library did not load.",
                )}{" "}
                <button type="button" className="mgx-link" onClick={load}>
                  {tr("Reîncearcă", "Try again")}
                </button>
              </>
            )}
          </p>
          <label>
            <span className="sr-only">{tr("Ordonează", "Sort")}</span>
            <select value={sort} onChange={(event) => setSort(event.target.value as MessageSort)}>
              <option value="relevance">{tr("Cele mai potrivite", "Best match")}</option>
              <option value="short">{tr("Cele mai scurte", "Shortest first")}</option>
              <option value="long">{tr("Cele mai lungi", "Longest first")}</option>
              <option value="az">{tr("Alfabetic", "Alphabetical")}</option>
            </select>
          </label>
        </div>

        {rows.length === 0 ? (
          <div className="mgx-glass mgx-empty">
            <p className="mgx-h2">
              {onlyFavorites
                ? tr("Nu ai încă mesaje preferate", "You have no favourite messages yet")
                : tr("Niciun mesaj nu se potrivește", "No message matches")}
            </p>
            <p className="mgx-muted">
              {onlyFavorites
                ? tr(
                    "Apasă pe inimă la un mesaj ca să-l păstrezi aici.",
                    "Tap the heart on a message to keep it here.",
                  )
                : tr(
                    "Am pregătit mai sus un mesaj pe care îl poți adapta alegerilor tale.",
                    "We have prepared a message above that you can adapt to your preferences.",
                  )}
            </p>
          </div>
        ) : (
          <ul className="mgx-notes">
            {rows.slice(0, visible).map((row) => {
              const favorite = favoriteKeys.has(row.key);
              return (
                <li key={row.key} className="mgx-note mgx-note--library">
                  {row.message && (
                    <ul className="mgx-note__tags" aria-label={tr("Categorii", "Categories")}>
                      <li>{label(OCCASIONS, row.message.occasion, lang)}</li>
                      <li>{label(RECIPIENTS, row.message.recipient, lang)}</li>
                      <li>{label(TONES, row.message.tone, lang)}</li>
                    </ul>
                  )}
                  <p className="mgx-note__text">{row.text}</p>
                  <div className="mgx-note__actions">
                    <div className="mgx-note__utility">
                      <button
                        type="button"
                        className="mgx-btn mgx-btn--small mgx-btn--ink"
                        onClick={async () => {
                          if (await copyText(row.text)) flash(`copy:${row.key}`);
                        }}
                      >
                        {flashed === `copy:${row.key}` ? (
                          <Check aria-hidden />
                        ) : (
                          <Copy aria-hidden />
                        )}
                        {flashed === `copy:${row.key}`
                          ? tr("Copiat", "Copied")
                          : tr("Copiază", "Copy")}
                      </button>
                      <button
                        type="button"
                        className="mgx-btn mgx-btn--small mgx-btn--ink"
                        aria-pressed={favorite}
                        aria-label={
                          favorite
                            ? tr("Scoate din preferate", "Remove from favourites")
                            : tr("Adaugă la preferate", "Add to favourites")
                        }
                        onClick={() =>
                          updateFavorites(
                            toggleFavorite(
                              favorites,
                              row.message ? { key: row.key } : { key: row.key, text: row.text },
                            ),
                          )
                        }
                      >
                        <Heart aria-hidden fill={favorite ? "currentColor" : "none"} />
                      </button>
                      {nativeShare ? (
                        <button
                          type="button"
                          className="mgx-btn mgx-btn--small mgx-btn--ink"
                          aria-label={tr("Distribuie mesajul", "Share the message")}
                          onClick={() => void shareText(row.text)}
                        >
                          <Share2 aria-hidden />
                        </button>
                      ) : (
                        <a
                          className="mgx-btn mgx-btn--small mgx-btn--ink"
                          href={whatsappShareUrl(row.text)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={tr("Trimite pe WhatsApp", "Send on WhatsApp")}
                        >
                          <Share2 aria-hidden />
                        </a>
                      )}
                    </div>
                    <div className="mgx-note__cta">
                      <button
                        type="button"
                        className="mgx-btn mgx-btn--small mgx-note__personalise"
                        onClick={() => go("composer", row)}
                      >
                        <Sparkles aria-hidden />
                        {tr("Personalizează", "Personalise")}
                      </button>
                      <button
                        type="button"
                        className="mgx-btn mgx-btn--small mgx-note__card"
                        onClick={() => go("/felicitari-personalizate", row)}
                      >
                        <Mail aria-hidden />
                        {tr("Pe felicitare", "On a card")}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {rows.length > visible && (
          <div className="mgx-more">
            <button
              type="button"
              className="mgx-btn mgx-btn--gold"
              onClick={() => setVisible((n) => n + PAGE)}
            >
              {tr("Arată mai multe mesaje", "Show more messages")}
            </button>
          </div>
        )}
      </div>
    </MagicShell>
  );
}
