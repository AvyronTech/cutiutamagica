import { useEffect, useRef, useState } from "react";
import { cardPdf, ensureCardFonts } from "@/features/magic/card-export";
import { renderCard } from "@/features/magic/card-render";
import { downloadBlob } from "@/features/magic/share";
import type { AdminOrder } from "@/lib/admin-contracts";
import type { PrintableCard } from "@/lib/magic-card-order";
function CardPrint({
  card,
  parentName,
  unit,
  index,
}: {
  card: PrintableCard;
  parentName: string;
  unit: number;
  index: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    void ensureCardFonts(card).then(() => {
      const ctx = canvas.current?.getContext("2d");
      if (active && ctx) renderCard(ctx, 320, 451, card);
    });
    return () => {
      active = false;
    };
  }, [card]);
  return (
    <article className="rounded-lg border border-slate-700 p-3">
      <h4 className="font-medium text-sm">
        {parentName} · exemplarul {unit + 1}
      </h4>
      <canvas
        ref={canvas}
        width={320}
        height={451}
        aria-label="Felicitare personalizată A6"
        className="w-full max-w-[190px] rounded-md mx-auto my-2"
      />
      <button
        type="button"
        disabled={busy}
        className="rounded-lg border border-amber-400/40 px-3 py-2 text-sm"
        onClick={async () => {
          setBusy(true);
          setError(false);
          try {
            downloadBlob(await cardPdf(card), `felicitare-A6-${index + 1}.pdf`);
          } catch {
            setError(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Se pregătește…" : "Descarcă PDF A6"}
      </button>
      {error && (
        <p role="alert" className="text-rose-200">
          Fișierul nu a putut fi pregătit.
        </p>
      )}
    </article>
  );
}
export function OrderMagicCards({ cards }: { cards: NonNullable<AdminOrder["magicCards"]> }) {
  return (
    <section className="my-3 rounded-xl border border-amber-400/40 bg-amber-400/5 p-3 text-slate-100">
      <h3 className="font-semibold">Felicitări personalizate · {cards.length}</h3>
      <p className="text-sm text-slate-300 mb-3">
        Tipărește fiecare configurație A6 și adaug-o lângă exemplarul indicat.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {cards.map((entry, index) => (
          <CardPrint key={index} {...entry} index={index} />
        ))}
      </div>
    </section>
  );
}
