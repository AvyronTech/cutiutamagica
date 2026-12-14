import "./product-encyclopedia.css";
import * as Dialog from "@radix-ui/react-dialog";
import { BookOpen, Image, Music2, Feather, X } from "lucide-react";
import type { CSSProperties } from "react";
import type { Product } from "@/data/products";
import { productEncyclopedia } from "@/data/product-encyclopedia";
import { isEnglishStore, storeText } from "@/i18n/storefront";
import { productScene } from "@/lib/product-themes";
import { ProductImage } from "./ProductImage";

export function ProductEncyclopedia({ product }: { product: Product }) {
  const english = isEnglishStore();
  const content = productEncyclopedia(
    { ...product, story: storeText(product.story), description: storeText(product.description) },
    english,
  );
  const theme = productScene(product.id, product.scene);
  return (
    <Dialog.Root>
      <div className="product-making-note product-encyclopedia-note">
        <Dialog.Trigger className="product-making-note__link">
          <span>
            <small>{english ? "The music box encyclopedia" : "Enciclopedia cutiuței"}</small>
            <strong>
              {english
                ? "Discover the image and melody’s story"
                : "Vezi povestea imaginii și a piesei"}
            </strong>
          </span>
          <BookOpen size={19} aria-hidden />
        </Dialog.Trigger>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="encyclopedia-overlay" />
        <Dialog.Content
          className="product-encyclopedia"
          data-scene={theme.scene}
          style={{ "--encyclopedia-accent": theme.accent } as CSSProperties}
        >
          <div className="product-encyclopedia__art" aria-hidden>
            <ProductImage src={product.image} alt="" sizes="(max-width: 640px) 90vw, 760px" />
          </div>
          <Dialog.Close
            className="product-encyclopedia__close"
            aria-label={english ? "Close encyclopedia" : "Închide enciclopedia"}
          >
            <X size={20} />
          </Dialog.Close>
          <header className="product-encyclopedia__header">
            <span>{english ? "The music box encyclopedia" : "Enciclopedia cutiuței"}</span>
            <Dialog.Title>{storeText(product.shortName || product.name)}</Dialog.Title>
            <Dialog.Description>
              {english
                ? "An image to discover. A melody to recognise. A story to make your own."
                : "O imagine de descoperit. O melodie de recunoscut. O poveste de făcut a ta."}
            </Dialog.Description>
          </header>
          <div className="product-encyclopedia__chapters">
            {(
              [
                [english ? "The image" : "Imaginea", content.image, Image],
                [english ? "The melody" : "Melodia", content.melody, Music2],
                [english ? "The story" : "Povestea", content.story, Feather],
              ] as const
            ).map(([title, text, Icon], i) => (
              <section key={title}>
                <span className="product-encyclopedia__chapter">
                  <Icon size={17} aria-hidden />0{i + 1}
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </section>
            ))}
          </div>
          <p className="product-encyclopedia__signature">
            {english
              ? "A melody. A story. A moment of your own."
              : "O melodie. O poveste. Un răgaz al tău."}
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
