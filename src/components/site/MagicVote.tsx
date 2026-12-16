import { useCarouselResize } from "./useCarouselResize";
import { useNearbyCarousel } from "./useNearbyCarousel";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight, Check, Pause, Play, Heart } from "lucide-react";
import type { VoteCandidate } from "@/lib/magic-vote";
import { isEnglishStore } from "@/i18n/storefront";
import { googleShopEvent } from "@/lib/google-analytics";
import { LANDING_CHAPTER } from "@/lib/landing-chapters";
import { currentVisualEffectsTier } from "@/lib/visual-performance";
import mobileAtelier from "@/assets/performance/catalog-atelier-mobile.avif?no-inline";
import "@/styles/gift-vote.css";
export function MagicVote() {
  const en = isEnglishStore(),
    t = (ro: string, english: string) => (en ? english : ro);
  const section = useRef<HTMLElement>(null),
    [visible, setVisible] = useState(false),
    [paused, setPaused] = useState(false),
    [selected, setSelected] = useState(0),
    [busy, setBusy] = useState<string | null>(null),
    [voted, setVoted] = useState<string[]>([]),
    [message, setMessage] = useState(""),
    [rich, setRich] = useState(false);
  const [ref, api] = useEmblaCarousel({
    watchResize: useCarouselResize(),
    align: "start",
    loop: false,
    duration: 28,
  });
  const viewportRef = useNearbyCarousel(ref);
  const query = useQuery({
    queryKey: ["magic-vote"],
    enabled: visible,
    staleTime: 60000,
    retry: false,
    queryFn: async () => {
      const r = await fetch("/api/v1/magic-vote");
      if (!r.ok) throw Error();
      return ((await r.json()) as { data: VoteCandidate[] }).data;
    },
  });
  useEffect(() => {
    setRich(
      currentVisualEffectsTier() === "full" &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    const element = section.current;
    if (!element) return;
    let inView = false;
    const sync = () => setVisible(inView && !document.hidden);
    const o = new IntersectionObserver(
      ([e]) => {
        inView = e.isIntersecting;
        sync();
      },
      { rootMargin: "150px" },
    );
    o.observe(element);
    document.addEventListener("visibilitychange", sync);
    return () => {
      o.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  useEffect(() => {
    if (!api) return;
    const sync = () => setSelected(api.selectedScrollSnap());
    api.on("select", sync);
    return () => {
      api.off("select", sync);
    };
  }, [api]);
  useEffect(() => {
    if (!api || !visible || paused || !rich || busy) return;
    const timer = setTimeout(
      () => (api.canScrollNext() ? api.scrollNext() : api.scrollTo(0)),
      5500,
    );
    return () => clearTimeout(timer);
  }, [api, visible, paused, rich, busy, selected, query.data]);
  async function vote(id: string) {
    setPaused(true);
    setBusy(id);
    setMessage("");
    try {
      const s = await fetch("/api/v1/magic-vote/session", { method: "POST" });
      const session = (await s.json()) as { data?: { voted: string[] } };
      if (!s.ok) throw Error();
      setVoted(session.data?.voted ?? []);
      const r = await fetch("/api/v1/magic-vote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ candidateId: id, website: "" }),
      });
      const result = (await r.json()) as {
        data?: { alreadyVoted: boolean };
        error?: { message: string };
      };
      if (!r.ok) throw Error(result.error?.message);
      setVoted((v) => [...new Set([...v, id])]);
      setMessage(
        t(
          "Mulțumim! Votul tău ne ajută să alegem următoarea poveste.",
          "Thank you! Your vote helps us choose the next story.",
        ),
      );
      if (!result.data?.alreadyVoted) googleShopEvent("magic_vote", { candidate_id: id });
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
  const candidates =
    query.data ??
    [1, 2, 3].map((n) => ({
      id: "magic-vote-" + n,
      title_ro: "Povestea " + ["I", "II", "III"][n - 1],
      title_en: "Story " + ["I", "II", "III"][n - 1],
      description_ro: "",
      description_en: "",
      image_url: "/brand/music-box-universal-320.webp",
      status: "draft",
      votes: 0,
    }));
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
        <p className="scene-eyebrow">{LANDING_CHAPTER.vote} · Magic Vote</p>
        <h2 id="vote-title">
          {t("Decide ", "Choose the ")}
          <em>{t("Magia.", "magic.")}</em>
        </h2>
        <p>
          {t(
            "Ce poveste ți-ar plăcea să asculți? Votează modelele propuse pentru următoarea colecție.",
            "Which story would you like to hear? Vote for the proposed models for our next collection.",
          )}
        </p>
      </header>
      <div
        ref={viewportRef}
        className="magic-vote__viewport"
        aria-roledescription="carousel"
        aria-label={t("Propuneri de cutiuțe", "Proposed music boxes")}
        onPointerEnter={() => setPaused(true)}
        onFocusCapture={() => setPaused(true)}
        onPointerDown={() => setPaused(true)}
      >
        <div className="magic-vote__track">
          {candidates.map((c) => (
            <article key={c.id} className="magic-vote__card">
              <img
                src={c.image_url}
                width={128}
                height={128}
                loading="lazy"
                decoding="async"
                alt={
                  c.status === "draft"
                    ? t("Cutiuță universală ilustrativă", "Illustrative universal music box")
                    : en
                      ? c.title_en
                      : c.title_ro
                }
              />
              <div>
                <h3>{en ? c.title_en : c.title_ro}</h3>
                <p>
                  {(en ? c.description_en : c.description_ro) ||
                    t(
                      "O nouă poveste prinde contur. Modelul va fi dezvăluit înainte de votare.",
                      "A new story is taking shape. The model will be revealed before voting opens.",
                    )}
                </p>
                <small>
                  {c.status === "draft"
                    ? t("În pregătire", "Coming soon")
                    : c.votes + " " + t("voturi", "votes")}
                </small>
                <button
                  type="button"
                  disabled={c.status !== "active" || voted.includes(c.id) || !!busy}
                  onClick={() => void vote(c.id)}
                >
                  {voted.includes(c.id) ? <Check size={14} /> : <Heart size={14} />}{" "}
                  {voted.includes(c.id)
                    ? t("Ai votat", "Voted")
                    : c.status === "active"
                      ? t("Votează", "Vote")
                      : c.status === "closed"
                        ? t("Vot încheiat", "Voting closed")
                        : t("În curând", "Coming soon")}
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
      <div className="magic-vote__controls">
        <button
          type="button"
          aria-label={t("Propunerea anterioară", "Previous proposal")}
          onClick={() => {
            setPaused(true);
            api?.scrollPrev();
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
            api?.scrollNext();
          }}
        >
          <ArrowRight size={16} />
        </button>
        <span>
          {t(
            "Fără cont · un vot pentru fiecare propunere",
            "No account needed · one vote per proposal",
          )}
        </span>
      </div>
      <p role="status" className="magic-vote__status">
        {message ||
          (query.isError
            ? t("Votarea nu este disponibilă acum.", "Voting is currently unavailable.")
            : "")}
      </p>
    </section>
  );
}
