import { Link } from "@tanstack/react-router";
import { ImagePlus, Palette, Music } from "lucide-react";

export function PersonalizationSpotlight() {
  return (
    <section
      id="personalizeaza"
      data-world="personalize"
      className="personalization-scene personalization-scene--compact"
      aria-labelledby="personalization-scene-title"
    >
      <div className="personalization-scene-glow" aria-hidden />
      <div className="personalization-compact-card" data-reveal>
        <div className="personalization-compact-copy">
          <p className="scene-eyebrow">
            <span>04</span> Fă-o numai a ta
          </p>
          <h2 id="personalization-scene-title">
            Personalizează <em>Cutiuța Magică.</em>
          </h2>
          <p>
            Alege o cutiuță bej sau neagră, ascultă melodia și așază pe capac fotografia ta sau o
            imagine din atelier.
          </p>
          <div className="personalization-compact-features" aria-label="Opțiuni de personalizare">
            <span>
              <Palette aria-hidden /> Două culori
            </span>
            <span>
              <ImagePlus aria-hidden /> Imagine pe capac
            </span>
            <span>
              <Music aria-hidden /> Melodie la alegere
            </span>
          </div>
          <Link to="/personalizeaza" className="magic-button">
            Personalizează Cutiuța
          </Link>
        </div>
        <div className="personalization-compact-visual" aria-hidden>
          <span className="personalization-compact-orbit" />
          <img
            src="/brand/music-box-universal.webp"
            alt=""
            width={800}
            height={800}
            loading="lazy"
            decoding="async"
          />
          <span className="personalization-compact-spark">✦</span>
        </div>
      </div>
    </section>
  );
}
