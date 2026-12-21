import { useCarouselResize } from "./useCarouselResize";
import { useNearbyCarousel } from "./useNearbyCarousel";
import { LANDING_CHAPTER } from "@/lib/landing-chapters";
import { isEnglishStore, storeText } from "@/i18n/storefront";
import { ChapterBackdrop } from "./ChapterBackdrop";
import { chapterMobileAvif } from "@/lib/chapter-artwork";
import { useCallback, useEffect, useRef, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { ProductImage } from "./ProductImage";
import { currentVisualEffectsTier } from "@/lib/visual-performance";

// Workshop previews are editorial until each exact model has a confirmed catalog record.
const previews = [
  {
    image: "/produse/preview/stapanul-inelelor.webp",
    ro: {
      theme: "Fantezie & aventură",
      title: "Stăpânul Inelelor",
      description:
        "O mică amintire a drumului prin Pământul de Mijloc. Pe capacul întunecat, inscripția Inelului înconjoară Frăția, iar ornamentele din lemn și manivela dau farmec acestei cutiuțe de colecție.",
      alt: "Cutiuță muzicală Stăpânul Inelelor, lemn închis cu Frăția pe capac, ornamente deschise și manivelă metalică laterală",
    },
    en: {
      theme: "Fantasy & adventure",
      title: "The Lord of the Rings",
      description:
        "A little keepsake of the journey through Middle-earth. The Ring's inscription encircles the Fellowship on the dark lid, while wooden ornaments and a hand crank lend the music box its charm.",
      alt: "Dark wooden Lord of the Rings music box with the Fellowship on the lid, pale ornaments and a metal side crank",
    },
  },
  {
    image: "/produse/preview/noapte-instelata.webp",
    ro: {
      theme: "Artă & visare",
      title: "Noapte înstelată",
      description:
        "O noapte în albastru și aur, inspirată de pictura lui Vincent van Gogh. Cerul învolburat și stelele luminoase îmbracă lemnul cutiuței, până pe capacul interior. O poveste pentru cei care găsesc emoție în artă.",
      alt: "Cutiuță muzicală Noapte înstelată, cu pictură albastră și galbenă pe capac și pereți, inspirată de Van Gogh, cu manivelă",
    },
    en: {
      theme: "Art & imagination",
      title: "Starry Night",
      description:
        "A night in blue and gold, inspired by Vincent van Gogh's painting. Swirling skies and glowing stars cover the wooden panels and inner lid. A story for those who find emotion in art.",
      alt: "Starry Night wooden music box with Van Gogh-inspired blue and yellow painted panels, inner lid and hand crank",
    },
  },
  {
    image: "/produse/preview/balerina.webp",
    ro: {
      theme: "Dans & eleganță",
      title: "Balerina",
      description:
        "Un moment de grație surprins pe capac, în lumina caldă a scenei. Cutiuța din lemn închis ascunde un mecanism muzical cu arc, care se armează din interior și păstrează liniile delicate ale carcasei.",
      alt: "Cutiuță muzicală Balerina, cu imagine aurie a unei balerine pe capac, mecanism interior cu arc și fără manivelă laterală",
    },
    en: {
      theme: "Dance & elegance",
      title: "The Ballerina",
      description:
        "A moment of grace captured on the lid in warm stage light. The dark wooden music box houses a spring-driven movement, wound from the inside to preserve the delicate lines of the case.",
      alt: "Dark wooden Ballerina music box with a golden ballerina image on the lid, an internal spring movement and no side crank",
    },
  },
] as const;

export function UpcomingCollection() {
  const english = isEnglishStore();
  const reduced = useReducedMotion();
  const [ref, api] = useEmblaCarousel({
    watchResize: useCarouselResize(),
    loop: false,
    align: "start",
    duration: reduced ? 0 : 30,
  });
  const viewportRef = useNearbyCarousel(ref);
  const [paused, setPaused] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [visible, setVisible] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [selected, setSelected] = useState(0);
  const [canScroll, setCanScroll] = useState(false);
  const [richEffects, setRichEffects] = useState(true);
  const [mounted, setMounted] = useState(false);
  const cooldownTimer = useRef<number | undefined>(undefined);
  const playing =
    richEffects && !reduced && !paused && !cooldown && visible && !interacting && canScroll;
  useEffect(() => setRichEffects(currentVisualEffectsTier() === "full"), []);
  useEffect(() => setMounted(true), []);
  const update = useCallback(() => {
    setSelected(api?.selectedScrollSnap() ?? 0);
    setCanScroll((api?.scrollSnapList().length ?? 0) > 1);
  }, [api]);
  useEffect(() => {
    if (!api) return;
    update();
    api.on("select", update).on("reInit", update);
    return () => {
      api.off("select", update).off("reInit", update);
    };
  }, [api, update]);
  useEffect(() => {
    if (!api) return;
    const node = api.rootNode();
    let inView = false;
    const sync = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        sync();
      },
      { threshold: 0.3 },
    );
    observer.observe(node);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [api]);
  useEffect(() => {
    if (!api || !playing) return;
    const timer = window.setTimeout(() => {
      if (api.canScrollNext()) api.scrollNext();
      else api.scrollTo(0);
    }, 5200);
    return () => window.clearTimeout(timer);
  }, [api, playing, selected]);
  useEffect(
    () => () => {
      if (cooldownTimer.current) window.clearTimeout(cooldownTimer.current);
    },
    [],
  );

  const moveManually = (direction: "previous" | "next") => {
    setCooldown(true);
    if (cooldownTimer.current) window.clearTimeout(cooldownTimer.current);
    cooldownTimer.current = window.setTimeout(() => setCooldown(false), 6000);
    if (!api) return;
    if (direction === "previous") {
      if (api.canScrollPrev()) api.scrollPrev();
      else api.scrollTo(api.scrollSnapList().length - 1);
    } else if (api.canScrollNext()) api.scrollNext();
    else api.scrollTo(0);
  };
  return (
    <section
      id="in-curand"
      data-world="future"
      className="upcoming-scene"
      aria-labelledby="upcoming-title"
    >
      <ChapterBackdrop
        source="/scenes/catalog-atelier.webp"
        mobile="/scenes/catalog-atelier-mobile.webp"
        mobileAvif={chapterMobileAvif["/scenes/catalog-atelier-mobile.webp"]}
        width={1672}
        height={941}
      />
      <header className="scene-heading" data-reveal>
        <p className="scene-eyebrow">
          {LANDING_CHAPTER.upcoming} <span>{storeText("Următorul capitol")}</span>
        </p>
        <h2 id="upcoming-title">
          {storeText("Magia care ")}
          <em>{storeText("urmează.")}</em>
        </h2>
        <p>
          {english
            ? "A first glimpse of three music boxes in the making, each with a story of its own."
            : "O primă privire asupra a trei cutiuțe muzicale în pregătire, fiecare cu propria poveste."}
        </p>
      </header>
      <div
        className="upcoming-viewport"
        data-reveal
        style={{ "--reveal-order": 1 } as React.CSSProperties}
        ref={viewportRef}
        role="region"
        aria-roledescription={english ? "carousel" : "carusel"}
        aria-label={english ? "Upcoming music boxes" : "Cutiuțe muzicale în pregătire"}
        onPointerEnter={() => setInteracting(true)}
        onPointerLeave={() => setInteracting(false)}
        onFocusCapture={() => setInteracting(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            setInteracting(false);
        }}
      >
        <div className="upcoming-track">
          {previews.map((preview) => {
            const copy = english ? preview.en : preview.ro;
            return (
              <article key={preview.image} className="upcoming-card" data-magic-card>
                <div className="upcoming-image">
                  <ProductImage
                    src={preview.image}
                    alt={copy.alt}
                    width={640}
                    height={427}
                    sizes="(max-width: 640px) 300px, (max-width: 820px) 280px, 250px"
                  />
                  <span>{english ? "Coming soon" : "În curând"}</span>
                </div>
                <div className="upcoming-copy">
                  <p className="scene-eyebrow">{copy.theme}</p>
                  <h3>{copy.title}</h3>
                  <p>{copy.description}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
      {canScroll && (
        <div className="carousel-controls">
          <button
            type="button"
            aria-label={storeText("Modelele precedente")}
            onClick={() => moveManually("previous")}
          >
            <ArrowLeft size={18} />
          </button>
          <button
            type="button"
            onClick={() => {
              if (playing) {
                setPaused(true);
              } else {
                setPaused(false);
                setCooldown(false);
              }
            }}
            aria-label={storeText(
              playing ? "Oprește derularea automată" : "Pornește derularea automată",
            )}
            disabled={(mounted && !!reduced) || !richEffects}
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button
            type="button"
            aria-label={storeText("Modelele următoare")}
            onClick={() => moveManually("next")}
          >
            <ArrowRight size={18} />
          </button>
        </div>
      )}
    </section>
  );
}
