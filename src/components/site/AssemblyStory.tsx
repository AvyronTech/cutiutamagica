import { isEnglishStore, storeText, storeFormat } from "@/i18n/storefront";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Pause, Play, RotateCw, Loader2 } from "lucide-react";
import { currentVisualEffectsTier, scenePixelRatio } from "@/lib/visual-performance";
import { useStoryPlayback } from "./useStoryPlayback";
import { AtelierRoom } from "./AtelierRoom";
import {
  assemblyChapterAt,
  assemblyChapters,
  assemblyCompleteAt,
  assemblyLidAngle,
  assemblyPieceAt,
  universalAssemblyProfile,
  assemblyProgress,
  assemblySequence,
} from "@/components/music-box/assembly-profiles";

const steps = [
  {
    title: "Totul începe cu baza.",
    detail:
      "Pe baza din lemn se așază mai întâi panoul din spate, apoi latura stângă, latura dreaptă și fața gravată. Privește cum intră fiecare îmbinare la locul ei.",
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

function scrollRange(section: HTMLElement, sticky: HTMLElement) {
  const offset = Number.parseFloat(getComputedStyle(sticky).top) || 0;
  return {
    start: window.scrollY + section.getBoundingClientRect().top - offset,
    length: Math.max(1, section.offsetHeight - sticky.offsetHeight),
  };
}

export default function AssemblyStory() {
  const root = useRef<HTMLElement>(null),
    sticky = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLDivElement>(null);
  const hotspot = useRef<HTMLButtonElement>(null);
  const playback = useStoryPlayback();
  const { moving, wake, stop, visibleStage, scene3dEnabled, sceneSettingsLoading } = playback;
  const [assembled, setAssembled] = useState(false);
  const profile = universalAssemblyProfile;
  const lidOverride = useRef<"closed" | "open" | null>(null);
  const [lidClosed, setLidClosed] = useState(false);
  const [pieceLabel, setPieceLabel] = useState<string>(assemblySequence.base.label);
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
      section = root.current,
      dock = sticky.current;
    if (
      !holder ||
      !section ||
      !dock ||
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
        const [T, { buildAssemblyModel }, { loadWoodVeneer }] = await Promise.all([
          import("three"),
          import("../music-box/assembly-model"),
          import("../music-box/surface-textures"),
        ]);
        const veneer = await loadWoodVeneer();
        if (disposed || !holder || !section) return;
        const renderer = new T.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: "default",
        });
        const gl = renderer.getContext();
        const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
        const softwareRenderer =
          debugInfo &&
          /swiftshader|llvmpipe|software rasterizer/i.test(
            String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)),
          );
        function resolution(settled: boolean) {
          return scenePixelRatio(
            holder!.clientWidth,
            holder!.clientHeight,
            Math.max(settled ? 1.6 : 1.1, devicePixelRatio),
            settled ? (softwareRenderer ? 2 : 2.5) : softwareRenderer ? 1.5 : 2,
            settled
              ? softwareRenderer || tier === "balanced"
                ? 3_000_000
                : 6_000_000
              : softwareRenderer || tier === "balanced"
                ? 1_800_000
                : 3_500_000,
          );
        }
        renderer.setPixelRatio(resolution(false));
        renderer.setClearColor(0x17120f, 0);
        renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = softwareRenderer ? 1.02 : 0.92;
        holder.appendChild(renderer.domElement);
        cleanup = () => {
          renderer.dispose();
          renderer.forceContextLoss();
          renderer.domElement.remove();
        };
        const scene = new T.Scene();
        const camera = new T.PerspectiveCamera(33, 1, 0.1, 100);
        scene.add(new T.HemisphereLight(0xf3ebdf, 0x594637, softwareRenderer ? 1.35 : 0.83));
        const key = new T.DirectionalLight(0xffeddb, 2.05);
        key.position.set(-6, 7, 3);
        scene.add(key);
        const rim = new T.DirectionalLight(0xf5e2c8, 0.9);
        rim.position.set(5, 7, -5);
        scene.add(rim);
        const warmFill = new T.PointLight(0xe4bc96, 2.1, 18, 2);
        warmFill.position.set(5, 4, 3);
        scene.add(warmFill);
        if (softwareRenderer) {
          // Keep the engraved surfaces visible while the compact reflection map loads.
          const softFill = new T.DirectionalLight(0xffe6cc, 0.82);
          softFill.position.set(1, 4, 8);
          scene.add(softFill);
        }
        const frame = buildAssemblyModel(
          profile,
          Math.min(16, renderer.capabilities.getMaxAnisotropy()),
          veneer,
        );
        const { root: model, tabletop, parts, lid, crank, grip, textures } = frame;
        scene.add(model, tabletop);
        if (tier === "full" && !softwareRenderer) {
          renderer.shadowMap.enabled = true;
          renderer.shadowMap.type = T.PCFSoftShadowMap;
          key.castShadow = true;
          key.shadow.mapSize.set(1024, 1024);
          key.shadow.camera.left = key.shadow.camera.bottom = -9;
          key.shadow.camera.right = key.shadow.camera.top = 9;
          key.shadow.camera.far = 35;
          key.shadow.normalBias = 0.025;
          model.traverse((object) => {
            if (object instanceof T.Mesh) {
              object.receiveShadow = true;
              // Flat printed surfaces follow the panel and do not cast their own shadow.
              object.castShadow = !(object.geometry instanceof T.PlaneGeometry);
            }
          });
        }
        let raf = 0,
          last = -1,
          lastLabel = "",
          inView = true;
        let lastFrame = 0,
          angle = 0,
          wasAssembled = false,
          lidAngle = 0,
          lastLidClosed = false,
          pointerX = 0,
          pointerY = 0,
          currentPointerX = 0,
          currentPointerY = 0;
        let progress = -1;
        let range = scrollRange(section, dock!);
        let slowFrames = 0;
        let overloadedFrames = 0;
        const crankPosition = new T.Vector3();
        function render(time: number) {
          raf = 0;
          if (disposed || !inView || document.hidden) return;
          if (
            (moving.current || softwareRenderer || tier === "balanced") &&
            time - lastFrame < 31
          ) {
            raf = requestAnimationFrame(render);
            return;
          }
          const frameTime = lastFrame ? time - lastFrame : 0;
          const elapsed = Math.min(0.08, Math.max(1 / 60, frameTime / 1000));
          lastFrame = time;
          const target = Math.max(0, Math.min(1, (window.scrollY - range.start) / range.length));
          const gap = Math.abs(target - progress);
          const previous = progress;
          if (progress < 0 || gap < 0.0007) progress = target;
          else progress += (target - progress) * (1 - Math.exp(-Math.max(1 / 60, elapsed) * 15));
          const p = progress;
          if (
            gap > 0.001 &&
            frameTime > 180 &&
            frameTime < 1000 &&
            renderer.getPixelRatio() <= 1.05
          ) {
            if (++overloadedFrames >= 14) {
              setFailed(true);
              return;
            }
          } else overloadedFrames = 0;
          if (gap > 0.001 && frameTime > 40 && frameTime < 2500) {
            if (++slowFrames >= 3) {
              renderer.setPixelRatio(
                Math.max(Math.min(1, resolution(false)), renderer.getPixelRatio() * 0.85),
              );
              slowFrames = 0;
            }
          } else slowFrames = 0;
          if (previous !== p) {
            const next = assemblyChapterAt(p);
            if (next !== last) {
              last = next;
              setStage(next);
            }
            const label = p >= assemblyCompleteAt ? steps[4].label : assemblyPieceAt(p).label;
            if (label !== lastLabel) {
              lastLabel = label;
              setPieceLabel(label);
            }
            for (const item of parts) {
              const approach = assemblyProgress(p, item.start, item.end);
              const remaining = 1 - approach;
              const tilt =
                1 - assemblyProgress(p, item.start, item.start + (item.end - item.start) * 0.83);
              item.group.position.copy(item.from).multiplyScalar(remaining);
              item.group.position.y += item.lift * 4 * approach * remaining;
              item.group.rotation.set(item.turn.x * tilt, item.turn.y * tilt, item.turn.z * tilt);
              item.group.visible = p >= item.start;
            }
          }
          const complete = p >= assemblyCompleteAt;
          if (complete !== wasAssembled) {
            wasAssembled = complete;
            setAssembled(complete);
            if (!complete) {
              lidOverride.current = null;
              stop();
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
          const closed =
            complete &&
            (lidOverride.current === "closed" ||
              (lidOverride.current === null && Math.abs(lidAngle) < 0.06));
          if (lastLidClosed !== closed) {
            lastLidClosed = closed;
            setLidClosed(closed);
          }
          if (complete && moving.current) angle += elapsed * Math.PI * 0.7;
          crank.rotation.x = angle;
          const pointerEase = 1 - Math.exp(-elapsed * 5);
          currentPointerX += (pointerX - currentPointerX) * pointerEase;
          currentPointerY += (pointerY - currentPointerY) * pointerEase;
          model.rotation.y = -0.07 * assemblyProgress(p, 0.78, 0.99);
          const cameraMoving =
            Math.abs(currentPointerX - pointerX) > 0.006 ||
            Math.abs(currentPointerY - pointerY) > 0.006;
          // Recover crisp details on a settled scene after the adaptive scroll render.
          const idle = progress === target && !moving.current && !lidMoving && !cameraMoving;
          const preferredDpr = resolution(idle);
          if (idle && renderer.getPixelRatio() !== preferredDpr)
            renderer.setPixelRatio(preferredDpr);
          else if (!idle && renderer.getPixelRatio() > preferredDpr)
            renderer.setPixelRatio(preferredDpr);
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
          const timberSweep = assemblyProgress(p, 0.065, 0.44);
          const mechanismDetail =
            assemblyProgress(p, 0.44, 0.59) * (1 - assemblyProgress(p, 0.67, 0.84));
          const portrait = assemblyProgress(p, assemblyCompleteAt, 0.99);
          const distance = Math.max(
            25.8 - 2.0 * mechanismDetail - 2.8 * portrait,
            10.1 / (0.58 * camera.aspect),
          );
          const azimuth =
            0.54 -
            0.4 * timberSweep +
            0.36 * mechanismDetail +
            0.22 * portrait +
            currentPointerX * 0.06;
          const elevation =
            0.62 + 0.25 * mechanismDetail + 0.1 * portrait - currentPointerY * 0.025;
          const centerY = 2.55 + 0.55 * mechanismDetail + 1.25 * portrait;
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
          if (
            ((moving.current && complete) || progress !== target || lidMoving || cameraMoving) &&
            !raf
          )
            raf = requestAnimationFrame(render);
        }
        const request = () => {
          if (raf || !inView || disposed || document.hidden) return;
          // An idle frame is not a GPU performance sample.
          lastFrame = 0;
          raf = requestAnimationFrame(render);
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
          scene.environmentIntensity = 0.75;
          request();
        }
        void loadLighting().catch(() => {
          /* Direct studio lights remain available. */
        });
        wake.current = request;
        const ro = new ResizeObserver(() => {
          range = scrollRange(section!, dock!);
          request();
        });
        ro.observe(holder);
        ro.observe(section!);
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
    const dock = sticky.current;
    if (!section || !dock || !staticScene || reduced) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = section.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) return;
      const range = scrollRange(section, dock);
      setStage(assemblyChapterAt((window.scrollY - range.start) / range.length));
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
  const formatter = new Intl.NumberFormat(isEnglishStore() ? "en-GB" : "ro-RO");
  const dimensions = profile.dimensions.map((value) => formatter.format(value)).join(" × ");
  const active = playback.phase !== "idle";
  const action = active ? "Oprește melodia" : "Învârte manivela";
  return (
    <>
      <section
        ref={root}
        id="constructie"
        className={`assembly-story ${reduced ? "assembly-story--static" : ""} ${interactive ? "assembly-story--interactive" : ""}`}
        data-stage={stage}
        data-model="universal"
        aria-label={storeText("Cum se construiește o cutiuță muzicală")}
      >
        <div className="assembly-sticky" ref={sticky}>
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
              <small>{storeText(ready && !fallback ? pieceLabel : steps[stage].label)}</small>
            </div>
            {(!ready || fallback) && (
              <img
                className="assembly-photo"
                src={`/atelier/construction/universal-stage-v2-${stage + 1}.webp`}
                srcSet={`/atelier/construction/universal-stage-v2-${stage + 1}-800.webp 800w, /atelier/construction/universal-stage-v2-${stage + 1}.webp 1600w`}
                sizes="(max-width: 767px) 100vw, 65vw"
                alt={storeText("Model universal Cutiuța Magică")}
                width={1600}
                height={1440}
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
            <div
              className="assembly-facts"
              aria-label={storeFormat`Detalii: ${steps[stage].label}`}
            >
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
            {assembled && !fallback && (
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
                    else if (root.current && sticky.current) {
                      const { start, length } = scrollRange(root.current, sticky.current);
                      const chapterProgress = i === 4 ? 1 : assemblyChapters[i] + 0.014;
                      window.scrollTo({
                        top: start + length * chapterProgress,
                        behavior: "smooth",
                      });
                    }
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
      <p className="assembly-dimensions">
        <span>{storeText("Proporții orientative ale modelului universal")}</span>
        <strong>≈ {dimensions} cm</strong>
      </p>
    </>
  );
}
