import { storeText } from "@/i18n/storefront";
import { ProductImage } from "@/components/site/ProductImage";
import { useEffect, useRef, useState } from "react";
import type { WorkshopBody } from "@/lib/workshop";
import type { createWorkshopModel, View } from "./model";

export default function Preview({
  body,
  photo,
  inside,
  outside,
  playing,
  audioAvailable,
  onCrank,
}: {
  body: WorkshopBody;
  photo: string;
  inside: string | null;
  outside: string | null;
  playing: boolean;
  audioAvailable: boolean;
  onCrank: () => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    panel = useRef<HTMLDivElement>(null),
    requested3d = useRef(false),
    previousBody = useRef(body.slug),
    engine = useRef<ReturnType<typeof createWorkshopModel> | null>(null);
  const [mode, setMode] = useState(false),
    [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [view, setView] = useState<View>("Ansamblu"),
    [open, setOpen] = useState(true);
  useEffect(() => {
    const changed = previousBody.current !== body.slug;
    previousBody.current = body.slug;
    if ((inside || outside || changed) && !error) setMode(true);
  }, [body.slug, inside, outside, error]);
  useEffect(() => {
    const node = host.current;
    if (!node || !mode) return;
    let active = true;
    setReady(false);
    setError("");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", {
      antialias: true,
      alpha: true,
      powerPreference: "low-power",
      failIfMajorPerformanceCaveat: !requested3d.current,
    });
    const debug = context?.getExtension("WEBGL_debug_renderer_info");
    const software =
      debug &&
      /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(
        String(context?.getParameter(debug.UNMASKED_RENDERER_WEBGL)),
      );
    if (!context || (software && !requested3d.current)) {
      context?.getExtension("WEBGL_lose_context")?.loseContext();
      setMode(false);
      setError("Previzualizare fotografică activă.");
      return;
    }
    import("./model")
      .then(async ({ createWorkshopModel, loadWoodVeneer }) => {
        const veneer = await loadWoodVeneer();
        if (!active) return;
        engine.current = createWorkshopModel(
          node,
          body,
          context,
          () => {
            setError("Previzualizare fotografică activă.");
            setMode(false);
          },
          storeText("Modelează perspectiva prin glisare sau folosește butoanele de vedere."),
          veneer,
        );
        setReady(true);
      })
      .catch(() => {
        if (active) {
          setMode(false);
          setError("Previzualizare fotografică activă.");
        }
      });
    return () => {
      active = false;
      if (engine.current) engine.current.dispose();
      else context.getExtension("WEBGL_lose_context")?.loseContext();
      engine.current = null;
    };
  }, [body, mode]);
  useEffect(() => {
    if (ready) engine.current?.texture("inside", inside ?? `/atelier/${body.slug}-1.jpg`);
  }, [inside, body, ready, mode]);
  useEffect(() => {
    if (ready) engine.current?.texture("outside", outside);
  }, [outside, ready, mode]);
  useEffect(() => {
    if (inside) {
      setView("Interior");
      setOpen(true);
    }
  }, [inside]);
  useEffect(() => {
    if (outside) {
      setView("Exterior");
      setOpen(false);
    }
  }, [outside]);
  useEffect(() => {
    if (ready) engine.current?.view(view);
  }, [view, ready, mode]);
  useEffect(() => {
    if (ready) engine.current?.open(open);
  }, [open, ready, mode]);
  useEffect(() => {
    if (ready) engine.current?.play(playing);
  }, [playing, ready, mode]);
  const active = mode && ready;
  return (
    <div ref={panel} className="work-preview" data-scene="atelier-cinema">
      <div
        className="work-stage"
        role="group"
        aria-label={storeText("Previzualizarea cutiuței în atelier")}
      >
        <div className="work-stage__room" aria-hidden="true" />
        {!active && (
          <ProductImage
            src={photo}
            alt={body.name}
            className="work-stage__photo"
            sizes="(max-width: 760px) 74vw, 440px"
            loading="eager"
          />
        )}
        {!mode && (
          <button
            className="work-start"
            onClick={() => {
              requested3d.current = true;
              setMode(true);
            }}
          >
            {storeText("Explorează în 3D")}
          </button>
        )}
        <div className="work-canvas" hidden={!mode} ref={host} />
      </div>
      {!active && (inside || outside) && (
        <div className="work-flat">
          {inside && (
            <figure>
              <img src={inside} alt={storeText("Imagine interioară")} />
              <figcaption>{storeText("Interior")}</figcaption>
            </figure>
          )}
          {outside && (
            <figure>
              <img src={outside} alt={storeText("Imagine exterioară")} />
              <figcaption>{storeText("Exterior")}</figcaption>
            </figure>
          )}
        </div>
      )}
      <div className="work-camera">
        {active && (
          <>
            <label>
              {storeText("Perspectivă")}{" "}
              <select
                value={view}
                onChange={(e) => {
                  const v = e.target.value as View;
                  setView(v);
                  if (v === "Exterior") setOpen(false);
                  if (v === "Interior" || v === "Mecanism") setOpen(true);
                }}
              >
                {["Ansamblu", "Interior", "Exterior", "Mecanism", "Lateral", "Dedesubt"].map(
                  (v) => (
                    <option key={v} value={v}>
                      {storeText(v)}
                    </option>
                  ),
                )}
              </select>
            </label>
            <div className="work-lid-actions">
              <button onClick={() => setOpen(!open)}>
                {storeText(open ? "Închide capacul" : "Deschide capacul")}
              </button>
              <button
                className="work-crank"
                onClick={onCrank}
                disabled={!audioAvailable}
                aria-pressed={playing}
              >
                {storeText(playing ? "Oprește manivela" : "Învârte manivela")}
              </button>
            </div>
            <button
              onClick={() => {
                setOpen(true);
                setView("Ansamblu");
                engine.current?.view("Ansamblu");
              }}
            >
              {storeText("Resetează")}
            </button>
          </>
        )}
        {typeof document !== "undefined" && document.fullscreenEnabled && (
          <button
            onClick={() => {
              void (
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : panel.current?.requestFullscreen()
              )?.catch(() => setError("Ecranul complet este indisponibil."));
            }}
          >
            {storeText("Ecran complet")}
          </button>
        )}
      </div>
      {error && <small role="status">{storeText(error)}</small>}
    </div>
  );
}
