import { BrandMark } from "./BrandMark";
import { storeText } from "@/i18n/storefront";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ImagePlus, Music, Palette, Sparkles } from "lucide-react";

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
          <p className="scene-eyebrow">{storeText(" Fă-o numai a ta")}</p>
          <h2 id="personalization-scene-title">{storeText("Personalizează Cutiuța")}</h2>
          <p>
            {storeText(
              "Dă o formă unei amintiri dragi. Alege detaliile care te reprezintă și vezi cum prind viață într-un cadou muzical.",
            )}
          </p>
          <div
            className="personalization-compact-features"
            aria-label={storeText("Opțiuni de personalizare")}
          >
            <span>
              <Palette aria-hidden />
              {storeText("Alege Culoarea Cutiuței")}
            </span>
            <span>
              <ImagePlus aria-hidden />
              {storeText("Imaginea ta pe Capac")}
            </span>
            <span>
              <Music aria-hidden />
              {storeText("Selectează Piesa Preferată")}
            </span>
          </div>
        </div>
        <div className="personalization-compact-visual" aria-hidden>
          <span className="personalization-compact-orbit" />
          <BrandMark className="personalization-compact-mark" sizes="180px" lazy />
          <span className="personalization-compact-spark">✦</span>
        </div>
        <div className="personalization-compact-actions">
          <Link to="/personalizeaza" className="magic-button personalization-compact-cta">
            <span className="personalization-compact-cta__seal" aria-hidden>
              <Sparkles size={16} />
            </span>
            <span>{storeText("Creează-ți Cutiuța Magică Unică!")}</span>
            <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
