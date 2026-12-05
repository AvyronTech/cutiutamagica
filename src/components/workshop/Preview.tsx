import { useEffect, useRef, useState } from "react";
import type { WorkshopBody } from "@/lib/workshop";
import type { createWorkshopModel, View } from "./model";

export default function Preview({
  body,
  photo,
  inside,
  outside,
  playing,
}: {
  body: WorkshopBody;
  photo: string;
  inside: string | null;
  outside: string | null;
  playing: boolean;
}) {
  const host = useRef<HTMLDivElement>(null),
    panel = useRef<HTMLDivElement>(null),
    requested3d = useRef(false),
    previousBody = useRef(body.slug),
    engine = useRef<ReturnType<typeof createWorkshopModel> | null>(null);
  const [mode, setMode] = useState(false),
    [photograph, setPhotograph] = useState(false),
    [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [view, setView] = useState<View>("Ansamblu"),
    [open, setOpen] = useState(true);
  useEffect(() => {
    const changed = previousBody.current !== body.slug;
    previousBody.current = body.slug;
    if ((inside || outside || changed) && !photograph && !error) setMode(true);
  }, [body.slug, inside, outside, photograph, error]);
  useEffect(() => {
    const node = host.current;
    if (!node || !mode) return;
    let active = true;
    setReady(false);
    setError("");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", {
      antialias: true,
      alpha: false,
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
      .then(({ createWorkshopModel }) => {
        if (!active) return;
        engine.current = createWorkshopModel(node, body, context, () => {
          setError("Previzualizare fotografică activă.");
          setMode(false);
        });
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
    if (ready)
      engine.current?.texture(
        "inside",
        inside ?? (body.slug === "kitten" ? "/produse/kitten/card.webp" : null),
      );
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
    <div ref={panel} className="work-preview">
      <div className="work-stage">
        <img
          hidden={active}
          src={
            !photograph &&
            !error &&
            !inside &&
            !outside &&
            body.slug === "kitten" &&
            body.version <= 2
              ? "/atelier/kitten-studio.webp"
              : photo
          }
          alt={body.name}
        />
        {!mode && !photograph && !error && (
          <button
            className="work-start"
            onClick={() => {
              requested3d.current = true;
              setMode(true);
            }}
          >
            Explorează în 3D
          </button>
        )}
        <div className="work-canvas" hidden={!mode} ref={host} />
        <div className="work-switch">
          <button
            aria-pressed={mode}
            onClick={() => {
              requested3d.current = true;
              setPhotograph(false);
              setMode(true);
            }}
          >
            3D
          </button>
          <button
            aria-pressed={photograph || !!error}
            onClick={() => {
              setPhotograph(true);
              setMode(false);
              setReady(false);
            }}
          >
            Fotografie
          </button>
        </div>
      </div>
      {!active && (inside || outside) && (
        <div className="work-flat">
          {inside && (
            <figure>
              <img src={inside} alt="Imagine interioară" />
              <figcaption>Interior</figcaption>
            </figure>
          )}
          {outside && (
            <figure>
              <img src={outside} alt="Imagine exterioară" />
              <figcaption>Exterior</figcaption>
            </figure>
          )}
        </div>
      )}
      <div className="work-camera">
        {active && (
          <>
            <label>
              Perspectivă{" "}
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
                    <option key={v}>{v}</option>
                  ),
                )}
              </select>
            </label>
            <button onClick={() => setOpen(!open)}>
              {open ? "Închide capacul" : "Deschide capacul"}
            </button>
            <button
              onClick={() => {
                setOpen(true);
                setView("Ansamblu");
                engine.current?.view("Ansamblu");
              }}
            >
              Resetează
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
            Ecran complet
          </button>
        )}
      </div>
      {error && <small role="status">{error}</small>}
    </div>
  );
}
