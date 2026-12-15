import { isEnglishStore, storeText, storeFormat } from "@/i18n/storefront";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Pause, Play, RotateCw, Loader2 } from "lucide-react";
import { currentVisualEffectsTier } from "@/lib/visual-performance";
import { useStoryPlayback } from "./useStoryPlayback";
import { AtelierRoom } from "./AtelierRoom";
import {
  assemblyLidAngle,
  assemblyProfiles,
  assemblyProgress,
  type AssemblyModel,
} from "@/components/music-box/assembly-profiles";

const steps = [
  {
    title: "Un loc pentru amintiri.",
    detail:
      "Panourile decupate se îmbină în dinți. Vezi cum se întâlnesc muchiile și straturile subțiri de lemn.",
    label: "Lemnul",
    facts: ["corp din lemn", "îmbinări vizibile", "interior protejat"],
  },
  {
    title: "O melodie ascunsă înăuntru.",
    detail:
      "Pinii cilindrului ating lamelele pieptenelui metalic. Vibrația lor transformă mișcarea într-o melodie familiară.",
    label: "Mecanismul",
    facts: ["cilindru cu pini", "pieptene metalic", "angrenaj manual"],
  },
  {
    title: "O poveste pe capac.",
    detail:
      "Capacul pivotează între cele două urechi laterale din lemn. Când se închide, muchiile lui coboară în conturul cutiuței.",
    label: "Capacul",
    facts: ["prinderi laterale", "ax de rotație", "capac încadrat"],
  },
  {
    title: "Tu îi dai prima notă.",
    detail:
      "Ultima piesă își găsește locul. Apasă manivela pentru a asculta cutiuțele din atelier. Un gest mic, o lume întreagă.",
    label: "Manivela",
    facts: ["ax metalic", "mâner rotativ", "ritm controlat de tine"],
  },
  {
    title: "Micuță. Memorabilă. A ta.",
    detail:
      "Lemnul, capacul, mecanismul: fiecare detaliu are locul lui. Acum povestea poate ajunge în colecția ta sau în mâinile cuiva drag.",
    label: "Emoția",
    facts: [
      "fără baterii",
      "sunet mecanic",
      "cadou cu poveste",
      "capac ilustrat",
      "cântă și cu capacul închis",
    ],
  },
];

export default function AssemblyStory() {
  const root = useRef<HTMLElement>(null),
    canvas = useRef<HTMLDivElement>(null);
  const hotspot = useRef<HTMLButtonElement>(null);
  const playback = useStoryPlayback();
  const { moving, wake, stop, visibleStage, scene3dEnabled, sceneSettingsLoading } = playback;
  const [assembled, setAssembled] = useState(false);
  const [selected, setSelected] = useState<AssemblyModel>("kitten");
  const profile = assemblyProfiles[selected];
  const lidOverride = useRef<"closed" | "open" | null>(null);
  const [lidClosed, setLidClosed] = useState(false);
  const [canInspectLid, setCanInspectLid] = useState(false);
  const [stage, setStage] = useState(0),
    [failed, setFailed] = useState(false),
    [ready, setReady] = useState(false);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (stage < 3) stop();
  }, [stage, stop]);
  useEffect(() => {
    const holder = canvas.current,
      section = root.current;
    if (
      !holder ||
      !section ||
      !scene3dEnabled ||
      sceneSettingsLoading ||
      reduced ||
      failed ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const tier = currentVisualEffectsTier();
    if (tier === "minimal" || !("IntersectionObserver" in window)) {
      setFailed(true);
      return;
    }
    let disposed = false,
      cleanup: (() => void) | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          void start();
        }
      },
      { rootMargin: `0px 0px -${Math.round(innerHeight * 0.65)}px 0px` },
    );
    observer.observe(section);
    async function start() {
      try {
        const [T, { buildAssemblyModel }] = await Promise.all([
          import("three"),
          import("../music-box/assembly-model"),
        ]);
        if (disposed || !holder || !section) return;
        const renderer = new T.WebGLRenderer({
          alpha: true,
          antialias: tier === "full",
          powerPreference: "default",
        });
        const gl = renderer.getContext();
        const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
        const softwareRenderer =
          debugInfo &&
          /swiftshader|llvmpipe|software rasterizer/i.test(
            String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)),
          );
        renderer.setPixelRatio(
          Math.min(
            devicePixelRatio,
            softwareRenderer ? 0.65 : tier === "balanced" ? 1 : 2,
            (tier === "full" ? 7680 : 2048) / Math.max(innerWidth, innerHeight),
          ),
        );
        renderer.setClearColor(0x17120f, 0);
        renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.92;
        holder.appendChild(renderer.domElement);
        cleanup = () => {
          renderer.dispose();
          renderer.forceContextLoss();
          renderer.domElement.remove();
        };
        const scene = new T.Scene();
        const camera = new T.PerspectiveCamera(33, 1, 0.1, 100);
        scene.add(new T.HemisphereLight(0xf3ebdf, 0x594637, 1.12));
        const key = new T.DirectionalLight(0xffeddb, 1.87);
        key.position.set(-6, 7, 3);
        scene.add(key);
        const rim = new T.DirectionalLight(0xf5e2c8, 1.05);
        rim.position.set(5, 7, -5);
        scene.add(rim);
        const warmFill = new T.PointLight(0xe4bc96, 3.8, 18, 2);
        warmFill.position.set(5, 4, 3);
        scene.add(warmFill);
        const frame = buildAssemblyModel(
          profile,
          Math.min(8, renderer.capabilities.getMaxAnisotropy()),
        );
        const { root: model, tabletop, parts, lid, crank, grip, textures } = frame;
        scene.add(model, tabletop);
        const loader = new T.TextureLoader();
        for (const { material, url } of frame.panels) {
          loader.load(url, (map) => {
            if (disposed) {
              map.dispose();
              return;
            }
            map.colorSpace = T.SRGBColorSpace;
            map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
            textures.add(map);
            material.color.set(0xffffff);
            material.map = map;
            material.needsUpdate = true;
            request();
          });
        }

        let raf = 0,
          last = -1,
          inView = true;
        let lastFrame = 0,
          angle = 0,
          wasAssembled = false,
          canInspect = false,
          lidAngle = 0,
          pointerX = 0,
          pointerY = 0,
          currentPointerX = 0,
          currentPointerY = 0;
        let progress = -1;
        let slowFrames = 0;
        let overloadedFrames = 0;
        const crankPosition = new T.Vector3();
        function render(time: number) {
          raf = 0;
          if (disposed || !inView || document.hidden) return;
          if ((moving.current || softwareRenderer) && time - lastFrame < 1000 / 30) {
            raf = requestAnimationFrame(render);
            return;
          }
          const frameTime = time - lastFrame;
          const elapsed = Math.min(0.08, Math.max(0, (time - lastFrame) / 1000));
          lastFrame = time;
          const rect = section!.getBoundingClientRect();
          const target = Math.max(
            0,
            Math.min(1, -rect.top / Math.max(1, section!.offsetHeight - innerHeight)),
          );
          const gap = Math.abs(target - progress);
          if (progress < 0 || gap > 0.3 || gap < 0.0007) progress = target;
          else progress += (target - progress) * (1 - Math.exp(-Math.max(1 / 60, elapsed) * 22));
          const p = progress;
          if (
            gap > 0.001 &&
            frameTime > 100 &&
            frameTime < 2500 &&
            renderer.getPixelRatio() <= 0.65
          ) {
            if (++overloadedFrames >= 5) {
              setFailed(true);
              return;
            }
          } else overloadedFrames = 0;
          if (gap > 0.001 && frameTime > 40 && frameTime < 2500) {
            if (++slowFrames >= 3) {
              renderer.setPixelRatio(Math.max(0.5, renderer.getPixelRatio() * 0.75));
              slowFrames = 0;
            }
          } else slowFrames = 0;
          const next = Math.min(4, Math.floor(p * 5));
          if (next !== last) {
            last = next;
            setStage(next);
          }
          for (const item of parts) {
            const amount = 1 - assemblyProgress(p, item.start, item.end);
            item.group.position.copy(item.from).multiplyScalar(amount);
            item.group.rotation.set(
              item.turn.x * amount,
              item.turn.y * amount,
              item.turn.z * amount,
            );
            item.group.visible = p >= item.start - 0.025;
          }
          if (canInspect !== p > 0.982) {
            canInspect = p > 0.982;
            setCanInspectLid(canInspect);
            if (!canInspect) {
              lidOverride.current = null;
              setLidClosed(false);
            }
          }
          const targetLid =
            lidOverride.current === "closed"
              ? 0
              : lidOverride.current === "open"
                ? (-profile.opening * Math.PI) / 180
                : assemblyLidAngle(p, profile.opening);
          const lidMoving = lidOverride.current !== null && Math.abs(lidAngle - targetLid) > 0.002;
          lidAngle = lidMoving
            ? lidAngle + (targetLid - lidAngle) * (1 - Math.exp(-Math.max(1 / 60, elapsed) * 7))
            : targetLid;
          lid.rotation.x = lidAngle;
          const complete = p >= 0.77;
          if (complete !== wasAssembled) {
            wasAssembled = complete;
            setAssembled(complete);
            if (!complete) stop();
          }
          if (complete && moving.current) angle += elapsed * Math.PI * 0.7;
          crank.rotation.x = angle;
          currentPointerX += (pointerX - currentPointerX) * 0.07;
          currentPointerY += (pointerY - currentPointerY) * 0.07;
          model.rotation.y = 0.025 - p * 0.17;
          const w = holder!.clientWidth,
            h = holder!.clientHeight;
          if (!w || !h) return;
          if (
            renderer.domElement.width !== Math.floor(w * renderer.getPixelRatio()) ||
            renderer.domElement.height !== Math.floor(h * renderer.getPixelRatio())
          ) {
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
          }
          const compact = w < 680;
          const distance = (compact ? 27.1 : 29.5) - p * 1.45;
          const azimuth = 0.38 - p * 0.07 + currentPointerX * 0.065;
          const elevation =
            0.43 +
            assemblyProgress(p, 0.12, 0.38) * 0.23 -
            assemblyProgress(p, 0.6, 0.89) * 0.03 -
            currentPointerY * 0.023;
          const centerY = 3.05 + assemblyProgress(p, 0.34, 0.65) * 0.78;
          const flatDistance = distance * Math.cos(elevation);
          camera.position.set(
            Math.sin(azimuth) * flatDistance,
            centerY + distance * Math.sin(elevation),
            Math.cos(azimuth) * flatDistance,
          );
          camera.lookAt(0.24, centerY, 0);
          renderer.render(scene, camera);
          if (hotspot.current) {
            grip.getWorldPosition(crankPosition).project(camera);
            hotspot.current.style.left = `${(crankPosition.x * 0.5 + 0.5) * w}px`;
            hotspot.current.style.top = `${(-crankPosition.y * 0.5 + 0.5) * h}px`;
            hotspot.current.style.visibility = complete ? "visible" : "hidden";
          }
          const cameraMoving =
            Math.abs(currentPointerX - pointerX) > 0.006 ||
            Math.abs(currentPointerY - pointerY) > 0.006;
          if (
            ((moving.current && complete) || progress !== target || lidMoving || cameraMoving) &&
            !raf
          )
            raf = requestAnimationFrame(render);
        }
        const request = () => {
          if (!raf && inView && !disposed && !document.hidden) raf = requestAnimationFrame(render);
        };
        const point = (event: PointerEvent) => {
          const bounds = holder!.getBoundingClientRect();
          pointerX = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width - 0.5));
          pointerY = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height - 0.5));
          request();
        };
        const resetPoint = () => {
          pointerX = 0;
          pointerY = 0;
          request();
        };
        const lightingRequest = new AbortController();
        async function loadLighting() {
          const response = await fetch("/atelier/studio-light.bin.gz", {
            signal: lightingRequest.signal,
          });
          if (!response.ok) return;
          let bytes = await response.arrayBuffer();
          if (new Uint8Array(bytes)[0] === 0x1f)
            bytes = await new Response(
              new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
            ).arrayBuffer();
          if (disposed || bytes.byteLength < 4) return;
          const header = new DataView(bytes),
            width = header.getUint16(0, true),
            height = header.getUint16(2, true);
          if (width !== 336 || height !== 256 || bytes.byteLength !== 4 + width * height * 8)
            return;
          const texture = new T.DataTexture(
            new Uint16Array(bytes, 4),
            width,
            height,
            T.RGBAFormat,
            T.HalfFloatType,
          );
          texture.mapping = T.CubeUVReflectionMapping;
          texture.minFilter = T.LinearFilter;
          texture.magFilter = T.LinearFilter;
          texture.colorSpace = T.LinearSRGBColorSpace;
          texture.needsUpdate = true;
          textures.add(texture);
          scene.environment = texture;
          request();
        }
        if (!softwareRenderer)
          void loadLighting().catch(() => {
            /* Direct studio lights remain available. */
          });
        wake.current = request;
        const ro = new ResizeObserver(request);
        ro.observe(holder);
        const io = new IntersectionObserver(([entry]) => {
          inView = entry.isIntersecting;
          if (inView) request();
        });
        io.observe(holder);
        const lost = (event: Event) => {
          event.preventDefault();
          stop();
          setFailed(true);
        };
        renderer.domElement.addEventListener("webglcontextlost", lost);
        holder.addEventListener("pointermove", point, { passive: true });
        holder.addEventListener("pointerleave", resetPoint);
        window.addEventListener("scroll", request, { passive: true });
        document.addEventListener("visibilitychange", request);
        setReady(true);
        request();
        cleanup = () => {
          lightingRequest.abort();
          cancelAnimationFrame(raf);
          wake.current = () => {};
          ro.disconnect();
          io.disconnect();
          window.removeEventListener("scroll", request);
          document.removeEventListener("visibilitychange", request);
          renderer.domElement.removeEventListener("webglcontextlost", lost);
          holder.removeEventListener("pointermove", point);
          holder.removeEventListener("pointerleave", resetPoint);
          scene.traverse((obj) => {
            const m = obj as import("three").Mesh;
            if (m.geometry) m.geometry.dispose();
            if (m.material) {
              for (const material of Array.isArray(m.material) ? m.material : [m.material])
                material.dispose();
            }
          });
          frame.materials.forEach((material) => material.dispose());
          textures.forEach((t) => t.dispose());
          renderer.dispose();
          renderer.forceContextLoss();
          renderer.domElement.remove();
        };
      } catch {
        if (!disposed) setFailed(true);
      }
    }
    return () => {
      disposed = true;
      observer.disconnect();
      cleanup?.();
    };
  }, [reduced, failed, moving, wake, stop, profile, scene3dEnabled, sceneSettingsLoading]);
  const staticScene = failed || !scene3dEnabled;
  const fallback = staticScene || reduced;
  useEffect(() => {
    const section = root.current;
    if (!section || !staticScene || reduced) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = section.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) return;
      const progress = -rect.top / Math.max(1, section.offsetHeight - innerHeight);
      setStage(Math.min(4, Math.max(0, Math.floor(progress * 5))));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [staticScene, reduced]);
  const interactive = fallback ? stage >= 3 : assembled;
  const active = playback.phase !== "idle";
  const action = active ? "Oprește melodia" : "Învârte manivela";
  return (
    <section
      ref={root}
      id="constructie"
      className={`assembly-story ${reduced ? "assembly-story--static" : ""} ${interactive ? "assembly-story--interactive" : ""}`}
      data-stage={stage}
      data-model={selected}
      aria-label={storeText("Cum se construiește o cutiuță muzicală")}
    >
      <div className="assembly-sticky">
        <div className="assembly-stage" ref={visibleStage}>
          <AtelierRoom />
          <div
            ref={canvas}
            className="assembly-canvas"
            aria-hidden
            style={{ visibility: fallback ? "hidden" : "visible" }}
          />
          <div className="assembly-stage-index" aria-hidden>
            <span>{storeText(String(stage + 1).padStart(2, "0"))}</span>
            <i />
            <small>{storeText(steps[stage].label)}</small>
          </div>
          {(!ready || fallback) && (
            <img
              className="assembly-photo"
              src={profile.poster}
              alt={storeText(profile.name)}
              width={720}
              height={720}
              decoding="async"
            />
          )}
          {!fallback && (
            <button
              type="button"
              ref={hotspot}
              className={`assembly-crank-target ${active ? "is-playing" : ""}`}
              style={{ visibility: "hidden" }}
              disabled={!playback.track}
              onClick={playback.toggle}
              aria-label={storeText(action)}
              aria-pressed={active}
              aria-describedby="assembly-hint"
              title={storeText(action)}
            >
              <span className="sr-only">{storeText(action)}</span>
            </button>
          )}
        </div>
        <div className="assembly-copy">
          <p className="scene-eyebrow">
            {storeText(String(stage + 1).padStart(2, "0"))} / 05 · {storeText(steps[stage].label)}
          </p>
          <h2>{storeText(steps[stage].title)}</h2>
          <p>{storeText(steps[stage].detail)}</p>
          <div className="assembly-model-pick">
            <label>
              <span>{storeText("Modelul de pe banc")}</span>
              <select
                value={selected}
                onChange={(event) => {
                  const value = event.target.value as AssemblyModel;
                  if (value === selected || !Object.hasOwn(assemblyProfiles, value)) return;
                  stop();
                  setReady(false);
                  setAssembled(false);
                  setCanInspectLid(false);
                  setLidClosed(false);
                  lidOverride.current = null;
                  setSelected(value);
                }}
              >
                {Object.entries(assemblyProfiles).map(([id, model]) => (
                  <option key={id} value={id}>
                    {storeText(model.name)}
                  </option>
                ))}
              </select>
            </label>
            <small>
              <span className="sr-only">{storeText("Dimensiuni aproximative")} </span>≈{" "}
              {profile.catalogDimensions
                .map((value) =>
                  new Intl.NumberFormat(isEnglishStore() ? "en-GB" : "ro-RO").format(value),
                )
                .join(" × ")}{" "}
              cm
            </small>
          </div>
          <div className="assembly-facts" aria-label={storeFormat`Detalii: ${steps[stage].label}`}>
            {steps[stage].facts.map((fact) => (
              <span key={fact}>{storeText(fact)}</span>
            ))}
          </div>
          {interactive && (
            <div className="assembly-interaction">
              <p id="assembly-hint">
                {storeText(
                  playback.track
                    ? "Apasă manivela. Ascultă povestea."
                    : "Fragmentul audio este momentan indisponibil.",
                )}
              </p>
              <button
                type="button"
                className="assembly-play"
                disabled={!playback.track}
                onClick={playback.toggle}
                aria-pressed={active}
              >
                {playback.phase === "loading" ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : active ? (
                  <Pause size={17} />
                ) : playback.track ? (
                  <Play size={17} />
                ) : (
                  <RotateCw size={17} />
                )}
                {storeText(playback.phase === "loading" ? "Se pregătește melodia…" : action)}
              </button>
              <span role="status" className="assembly-audio-status">
                {storeText(
                  playback.error ||
                    (playback.phase === "playing" && playback.track
                      ? "Melodia se aude. Apasă din nou pentru oprire."
                      : ""),
                )}
              </span>
            </div>
          )}
          {canInspectLid && !fallback && (
            <button
              type="button"
              className="assembly-lid-button"
              onClick={() => {
                lidOverride.current = lidClosed ? "open" : "closed";
                setLidClosed(!lidClosed);
                wake.current();
              }}
            >
              {storeText(lidClosed ? "Deschide capacul" : "Închide capacul")}
            </button>
          )}
          <div className="assembly-chapters">
            {steps.map((s, i) => (
              <button
                key={s.label}
                aria-label={storeFormat`Etapa ${i + 1}: ${s.label}`}
                aria-current={i === stage ? "step" : undefined}
                onClick={() => {
                  if (reduced) setStage(i);
                  else if (root.current)
                    window.scrollTo({
                      top:
                        scrollY +
                        root.current.getBoundingClientRect().top +
                        (root.current.offsetHeight - innerHeight) * (i === 4 ? 1 : (i + 0.82) / 5),
                      behavior: reduced ? "instant" : "smooth",
                    });
                }}
              >
                <span />
              </button>
            ))}
          </div>
          {stage === 4 && (
            <Link to="/produse" className="magic-button">
              {storeText("Alege-ți cutiuța")}
              <ArrowUpRight size={16} />
            </Link>
          )}
        </div>
      </div>
      <audio
        ref={playback.audio}
        src={playback.track?.url}
        preload="none"
        onPlaying={playback.playing}
        onWaiting={playback.waiting}
        onPause={(event) => {
          if (!event.currentTarget.ended) playback.stop();
        }}
        onEnded={playback.next}
        onError={playback.failed}
      />
    </section>
  );
}
