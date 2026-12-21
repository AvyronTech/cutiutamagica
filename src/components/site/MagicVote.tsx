import { VoteNotification } from "./VoteNotification";
import { useCarouselResize } from "./useCarouselResize";
import { useNearbyCarousel } from "./useNearbyCarousel";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import useEmblaCarousel from "embla-carousel-react";
import { useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Pause, Play, Heart, RotateCcw } from "lucide-react";
import type { PublicVoteCandidate } from "@/lib/magic-vote";
import { isEnglishStore } from "@/i18n/storefront";
import { googleShopEvent } from "@/lib/google-analytics";
import { LANDING_CHAPTER } from "@/lib/landing-chapters";
import { currentVisualEffectsTier } from "@/lib/visual-performance";
import { ProductImage } from "./ProductImage";
import mobileAtelier from "@/assets/performance/catalog-atelier-mobile.avif?no-inline";
import "@/styles/gift-vote.css";

const endpoint = "/api/v1/magic-vote";
const sessionKey = ["magic-vote-session"];
type VoteSession = { voted: string[] };
async function readResult<T>(response: Response): Promise<T> {
  const body = (await response.json()) as { data: T };
  if (!response.ok) throw Error();
  return body.data;
}

export function MagicVote({ initialCandidates }: { initialCandidates?: PublicVoteCandidate[] }) {
  const en = isEnglishStore();
  const t = (ro: string, english: string) => (en ? english : ro);
  const reduced = useReducedMotion();
  const queryClient = useQueryClient();
  const section = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [selected, setSelected] = useState(0);
  const [canScroll, setCanScroll] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [rich, setRich] = useState(false);
  const [ref, api] = useEmblaCarousel({
    watchResize: useCarouselResize(),
    align: "start",
    loop: false,
    duration: reduced ? 0 : 28,
  });
  const viewportRef = useNearbyCarousel(ref);
  const query = useQuery({
    queryKey: ["magic-vote"],
    enabled: visible,
    initialData: initialCandidates,
    staleTime: 0,
    retry: false,
    queryFn: async () =>
      readResult<PublicVoteCandidate[]>(await fetch(endpoint, { cache: "no-store" })),
  });
  const session = useQuery({
    queryKey: sessionKey,
    enabled: visible,
    staleTime: 0,
    retry: false,
    queryFn: async () =>
      readResult<VoteSession>(await fetch(`${endpoint}/session`, { cache: "no-store" })),
  });
  const voted = session.data?.voted ?? [];
  const candidates = query.data ?? [];
  useEffect(() => {
    setRich(currentVisualEffectsTier() === "full" && !reduced);
    const element = section.current;
    if (!element) return;
    let inView = false;
    const sync = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        sync();
      },
      { rootMargin: "150px" },
    );
    observer.observe(element);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [reduced]);
  useEffect(() => {
    if (!api) return;
    const sync = () => {
      setSelected(api.selectedScrollSnap());
      setCanScroll(api.scrollSnapList().length > 1);
    };
    sync();
    api.on("select", sync).on("reInit", sync);
    return () => {
      api.off("select", sync).off("reInit", sync);
    };
  }, [api]);
  useEffect(() => {
    if (!api || !canScroll || !visible || paused || !rich || busy) return;
    const timer = setTimeout(
      () => (api.canScrollNext() ? api.scrollNext() : api.scrollTo(0)),
      5500,
    );
    return () => clearTimeout(timer);
  }, [api, canScroll, visible, paused, rich, busy, selected, query.data]);

  async function vote(id: string) {
    setPaused(true);
    setBusy(id);
    setMessage("");
    try {
      const current = await readResult<VoteSession>(
        await fetch(`${endpoint}/session`, { method: "POST" }),
      );
      queryClient.setQueryData(sessionKey, current);
      if (current.voted.length) {
        setMessage(
          t(
            "Ai ales deja o cutiuță. Poți retrage votul și alege din nou.",
            "You've already chosen a music box. You can withdraw your vote and choose again.",
          ),
        );
        return;
      }
      const result = await readResult<{ choices: string[]; alreadyVoted: boolean }>(
        await fetch(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ candidateId: id, website: "" }),
        }),
      );
      queryClient.setQueryData<VoteSession>(sessionKey, { voted: result.choices });
      if (!result.alreadyVoted) {
        setMessage(
          t(
            "Mulțumim! Ai adăugat un strop de magie următoarei noastre povești. ✨",
            "Thank you! You've added a little magic to our next story. ✨",
          ),
        );
        googleShopEvent("magic_vote", { candidate_id: id });
      } else if (result.choices.length) {
        setMessage(
          t(
            "Alegerea ta este deja înregistrată. Mulțumim!",
            "Your choice is already recorded. Thank you!",
          ),
        );
      } else {
        setMessage(
          t(
            "De la această conexiune a fost deja înregistrat un vot.",
            "A vote has already been recorded from this connection.",
          ),
        );
      }
      await query.refetch();
    } catch {
      setMessage(
        t(
          "Votul nu a putut fi înregistrat. Încearcă din nou puțin mai târziu.",
          "Your vote could not be recorded. Please try again later.",
        ),
      );
    } finally {
      setBusy(null);
    }
  }
  async function resetVote() {
    setPaused(true);
    setBusy("reset");
    setMessage("");
    try {
      const current = await readResult<VoteSession>(await fetch(endpoint, { method: "DELETE" }));
      queryClient.setQueryData(sessionKey, current);
      await query.refetch();
      setMessage(
        t(
          "Votul tău a fost retras. Poți alege din nou.",
          "Your vote has been withdrawn. You can choose again.",
        ),
      );
    } catch {
      setMessage(
        t(
          "Votul nu a putut fi retras. Încearcă mai târziu.",
          "Your vote could not be withdrawn. Please try again later.",
        ),
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      ref={section}
      className="magic-vote"
      id="decide-magia"
      data-world="future"
      aria-labelledby="vote-title"
    >
      <picture className="magic-vote__art" aria-hidden="true">
        <source type="image/avif" media="(max-width: 640px)" srcSet={mobileAtelier} />
        <source media="(max-width: 640px)" srcSet="/scenes/catalog-atelier-mobile.webp" />
        <img
          src="/scenes/catalog-atelier.webp"
          alt=""
          width={1672}
          height={941}
          loading="lazy"
          decoding="async"
          fetchPriority="low"
        />
      </picture>
      <header>
        <p className="scene-eyebrow">
          {LANDING_CHAPTER.vote} · {t("Vot Magic", "Magic Vote")}
        </p>
        <h2 id="vote-title">
          {t("Decide ", "Choose the ")}
          <em>{t("Magia.", "magic.")}</em>
        </h2>
        <p>
          {t(
            "Care cutiuță ai vrea să vină în colecție? Alege povestea care te inspiră cel mai mult.",
            "Which music box would you like to see in the collection? Choose the story that inspires you most.",
          )}
        </p>
      </header>
      <div
        ref={viewportRef}
        className="magic-vote__viewport"
        role="region"
        aria-roledescription={t("carusel", "carousel")}
        aria-label={t("Propuneri de cutiuțe", "Proposed music boxes")}
        onPointerEnter={() => setPaused(true)}
        onFocusCapture={() => setPaused(true)}
        onPointerDown={() => setPaused(true)}
      >
        <div className="magic-vote__track">
          {candidates.map((candidate) => {
            const chosen = voted.includes(candidate.id);
            const title = en ? candidate.title_en : candidate.title_ro;
            return (
              <article
                key={candidate.id}
                className="magic-vote__card"
                data-chosen={chosen || undefined}
              >
                <ProductImage
                  src={candidate.image_url}
                  width={480}
                  height={480}
                  alt={title}
                  sizes="(max-width:640px) 112px, 126px"
                />
                <div className="magic-vote__copy">
                  <h3>{title}</h3>
                  <p>{en ? candidate.description_en : candidate.description_ro}</p>
                  <small>
                    {candidate.status === "draft"
                      ? t("În pregătire", "Coming soon")
                      : `${candidate.votes.toLocaleString(en ? "en-GB" : "ro-RO")} ${candidate.votes === 1 ? t("vot", "vote") : t("voturi", "votes")}`}
                  </small>
                  <button
                    type="button"
                    aria-pressed={chosen}
                    disabled={
                      candidate.status !== "active" ||
                      voted.length > 0 ||
                      !!busy ||
                      session.isPending ||
                      session.isError ||
                      query.isError
                    }
                    onClick={() => void vote(candidate.id)}
                  >
                    {chosen ? <Check size={14} aria-hidden /> : <Heart size={14} aria-hidden />}
                    {chosen
                      ? t("Ai votat", "Voted")
                      : candidate.status === "active"
                        ? t("Votează", "Vote")
                        : candidate.status === "closed"
                          ? t("Vot încheiat", "Voting closed")
                          : t("În curând", "Coming soon")}
                  </button>
                </div>
                {chosen && session.isSuccess && (
                  <VoteNotification candidateId={candidate.id} title={title} en={en} />
                )}
              </article>
            );
          })}
        </div>
      </div>
      <div className="magic-vote__controls">
        {canScroll && (
          <>
            <button
              type="button"
              aria-label={t("Propunerea anterioară", "Previous proposal")}
              onClick={() => {
                setPaused(true);
                if (api?.canScrollPrev()) api.scrollPrev();
                else api?.scrollTo(api.scrollSnapList().length - 1);
              }}
            >
              <ArrowLeft size={16} />
            </button>
            {rich && (
              <button
                type="button"
                aria-label={
                  paused
                    ? t("Pornește derularea", "Resume carousel")
                    : t("Oprește derularea", "Pause carousel")
                }
                onClick={() => setPaused(!paused)}
              >
                {paused ? <Play size={14} /> : <Pause size={14} />}
              </button>
            )}
            <button
              type="button"
              aria-label={t("Propunerea următoare", "Next proposal")}
              onClick={() => {
                setPaused(true);
                if (api?.canScrollNext()) api.scrollNext();
                else api?.scrollTo(0);
              }}
            >
              <ArrowRight size={16} />
            </button>
          </>
        )}
        <span>
          {t(
            "Fără cont · un vot pentru o singură cutiuță",
            "No account needed · one vote for one music box",
          )}
        </span>
        {voted.length > 0 && (
          <button
            type="button"
            className="magic-vote__reset"
            disabled={!!busy}
            onClick={() => void resetVote()}
          >
            <RotateCcw size={12} aria-hidden /> {t("Resetează votul meu", "Reset my vote")}
          </button>
        )}
      </div>
      <p role="status" className="magic-vote__status">
        {message ||
          (query.isError || session.isError
            ? t("Votarea nu este disponibilă acum.", "Voting is currently unavailable.")
            : query.isPending
              ? t("Se încarcă propunerile…", "Loading proposals…")
              : "")}
      </p>
    </section>
  );
}
