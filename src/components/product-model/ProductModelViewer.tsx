import { useEffect, useRef, useState } from "react";
import {
  Rotate3D,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  MoveDown,
} from "lucide-react";
import { storeText } from "@/i18n/storefront";
import type { createProductModelEngine } from "./engine";
export default function ProductModelViewer({
  url,
  poster,
  title,
}: {
  url: string;
  poster?: string | null;
  title: string;
}) {
  const host = useRef<HTMLDivElement>(null),
    engine = useRef<Awaited<ReturnType<typeof createProductModelEngine>> | null>(null);
  const [requested, setRequested] = useState(false),
    [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [open, setOpen] = useState(true);
  useEffect(() => {
    if (!requested || !host.current) return;
    const controller = new AbortController();
    let active = true;
    setError("");
    setReady(false);
    const timeout = setTimeout(() => controller.abort(), 35_000);
    import("./engine")
      .then(({ createProductModelEngine }) =>
        createProductModelEngine(host.current!, url, controller.signal, () => {
          setRequested(false);
          setError("Previzualizare fotografică activă.");
        }),
      )
      .then((value) => {
        clearTimeout(timeout);
        if (!active) {
          value.dispose();
          return;
        }
        engine.current = value;
        value.open(true);
        setOpen(true);
        setReady(true);
      })
      .catch(() => {
        clearTimeout(timeout);
        if (active) {
          setRequested(false);
          setError("Modelul 3D nu poate fi încărcat. Fotografiile rămân disponibile.");
        }
      });
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
      engine.current?.dispose();
      engine.current = null;
    };
  }, [url, requested]);
  return (
    <div className="product-model-viewer" data-model-ready={(ready && requested) || undefined}>
      <div
        className="product-model-stage"
        tabIndex={0}
        role="group"
        aria-label={`${storeText("Vedere 360 de grade")}: ${storeText(title)}`}
        onKeyDown={(event) => {
          if (!ready || event.target !== event.currentTarget) return;
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            engine.current?.rotate(event.key === "ArrowLeft" ? -0.3 : 0.3);
          }
          if (event.key === "Home") {
            event.preventDefault();
            engine.current?.reset();
          }
        }}
      >
        {(!ready || !requested) && poster && (
          <img src={poster} alt={storeText(title)} loading="lazy" decoding="async" />
        )}
        <div ref={host} className="product-model-canvas" hidden={!requested} />
        {!requested && (
          <button type="button" className="product-model-start" onClick={() => setRequested(true)}>
            <Rotate3D size={18} />
            {storeText(error ? "Reîncearcă 3D" : "Explorează în 3D")}
          </button>
        )}
        {requested && !ready && (
          <span className="product-model-start" role="status">
            {storeText("Se încarcă modelul 3D…")}
          </span>
        )}
      </div>
      {requested && ready && (
        <div className="product-model-controls" aria-label={storeText("Controale model 3D")}>
          <button
            type="button"
            aria-label={storeText("Rotește spre stânga")}
            onClick={() => engine.current?.rotate(-0.4)}
          >
            <ChevronLeft size={17} />
          </button>
          <button
            type="button"
            aria-label={storeText("Rotește spre dreapta")}
            onClick={() => engine.current?.rotate(0.4)}
          >
            <ChevronRight size={17} />
          </button>
          <button
            type="button"
            aria-label={storeText("Apropie modelul")}
            onClick={() => engine.current?.zoom(0.85)}
          >
            <ZoomIn size={17} />
          </button>
          <button
            type="button"
            aria-label={storeText("Depărtează modelul")}
            onClick={() => engine.current?.zoom(1.15)}
          >
            <ZoomOut size={17} />
          </button>
          <button
            type="button"
            onClick={() => {
              engine.current?.open(!open);
              setOpen(!open);
            }}
          >
            {storeText(open ? "Închide capacul" : "Deschide capacul")}
          </button>
          <button
            type="button"
            aria-label={storeText("Vezi partea de jos")}
            onClick={() => engine.current?.underside()}
          >
            <MoveDown size={17} />
          </button>
          <button
            type="button"
            aria-label={storeText("Resetează perspectiva")}
            onClick={() => engine.current?.reset()}
          >
            <RotateCcw size={17} />
          </button>
        </div>
      )}
      {error && (
        <p className="product-model-note" role="status">
          {storeText(error)}
        </p>
      )}
    </div>
  );
}
