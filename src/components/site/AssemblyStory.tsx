import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Pause, Play, RotateCw, Loader2 } from "lucide-react";
import { currentVisualEffectsTier } from "@/lib/visual-performance";
import { useStoryPlayback } from "./useStoryPlayback";

const steps = [
  {
    title: "Un loc pentru amintiri.",
    detail:
      "Corpul compact din lemn gravat păstrează proporțiile cutiuțelor noastre: muchii tactile, îmbinări în trepte și panouri decupate cu detalii fine.",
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
      "Capacul din lemn se ridică pe două balamale. Pe fața interioară apare ilustrația, înconjurată de marginea gravată.",
    label: "Capacul",
    facts: ["balamale metalice", "placă ilustrată", "ramă din lemn"],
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
    facts: ["fără baterii", "sunet mecanic", "cadou cu poveste"],
  },
];

export default function AssemblyStory() {
  const root = useRef<HTMLElement>(null),
    canvas = useRef<HTMLDivElement>(null);
  const hotspot = useRef<HTMLButtonElement>(null);
  const playback = useStoryPlayback();
  const { moving, wake, stop, visibleStage } = playback;
  const [assembled, setAssembled] = useState(false);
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
      { rootMargin: "90px" },
    );
    observer.observe(section);
    async function start() {
      try {
        const [T, roundedGeometryModule, { mergeGeometries }] = await Promise.all([
          import("three"),
          import("three/examples/jsm/geometries/RoundedBoxGeometry.js"),
          import("three/examples/jsm/utils/BufferGeometryUtils.js"),
        ]);
        const { RoundedBoxGeometry } = roundedGeometryModule;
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
        renderer.toneMappingExposure = 1.18;
        renderer.shadowMap.enabled = false;
        renderer.shadowMap.type = T.PCFShadowMap;
        holder.appendChild(renderer.domElement);
        const scene = new T.Scene();
        const camera = new T.PerspectiveCamera(32, 1, 0.1, 100);
        camera.position.set(11.5, 8.4, 13.8);
        camera.lookAt(0, 0, 0);
        scene.add(new T.HemisphereLight(0xffe9c5, 0x211a18, 2.15));
        const key = new T.DirectionalLight(0xffcc87, 4.8);
        key.position.set(-6, 9, 7);
        key.castShadow = renderer.shadowMap.enabled;
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.camera.near = 1;
        key.shadow.camera.far = 30;
        key.shadow.camera.left = -8;
        key.shadow.camera.right = 8;
        key.shadow.camera.top = 8;
        key.shadow.camera.bottom = -8;
        scene.add(key);
        const rim = new T.DirectionalLight(0x9bc3da, 2.8);
        rim.position.set(5, 4, -6);
        scene.add(rim);
        const warmFill = new T.PointLight(0xe09a49, 12, 16, 2);
        warmFill.position.set(-4, 1, 5);
        scene.add(warmFill);
        const textures: import("three").Texture[] = [];
        const woodCanvas = document.createElement("canvas");
        woodCanvas.width = 512;
        woodCanvas.height = 512;
        const ctx = woodCanvas.getContext("2d")!;
        ctx.fillStyle = "#53341f";
        ctx.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 210; i++) {
          const y = i * 2.45;
          ctx.strokeStyle = `rgba(${i % 3 === 0 ? "215,167,103" : "22,12,7"},${0.07 + (i % 7) * 0.013})`;
          ctx.lineWidth = 0.6 + (i % 4) * 0.4;
          ctx.beginPath();
          for (let x = 0; x <= 512; x += 8) {
            const yy = y + Math.sin(x * 0.021 + i) * 2.2 + Math.sin(x * 0.05 + i * 0.31) * 0.7;
            if (x === 0) ctx.moveTo(x, yy);
            else ctx.lineTo(x, yy);
          }
          ctx.stroke();
        }
        const texture = new T.CanvasTexture(woodCanvas);
        texture.colorSpace = T.SRGBColorSpace;
        texture.wrapS = texture.wrapT = T.RepeatWrapping;
        texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        textures.push(texture);
        const wood = new T.MeshStandardMaterial({
          map: texture,
          roughness: 0.54,
          color: 0xbda484,
        });
        const darkWood = new T.MeshStandardMaterial({
          map: texture,
          roughness: 0.66,
          color: 0x4d4943,
        });
        const carvedWood = new T.MeshStandardMaterial({
          map: texture,
          roughness: 0.62,
          color: 0xc3a77c,
        });
        const brass = new T.MeshStandardMaterial({
          color: 0xc09a58,
          metalness: 0.84,
          roughness: 0.25,
        });
        const steel = new T.MeshStandardMaterial({
          color: 0xc7c6b1,
          metalness: 0.85,
          roughness: 0.26,
        });
        const shadow = new T.MeshStandardMaterial({ color: 0x20170f, roughness: 0.8 });
        const felt = new T.MeshStandardMaterial({ color: 0x281f19, roughness: 0.96 });
        const model = new T.Group();
        scene.add(model);
        const parts: {
          group: import("three").Group;
          from: import("three").Vector3;
          to: import("three").Vector3;
          rotation: import("three").Vector3;
          at: number;
        }[] = [];
        function part(at: number, from: number[], to: number[], rotation = [0, 0, 0]) {
          const group = new T.Group();
          model.add(group);
          parts.push({
            group,
            from: new T.Vector3(...from),
            to: new T.Vector3(...to),
            rotation: new T.Vector3(...rotation),
            at,
          });
          return group;
        }
        function block(
          group: import("three").Group,
          w: number,
          h: number,
          d: number,
          x: number,
          y: number,
          z: number,
          mat: import("three").Material = wood,
          radius = 0.055,
        ) {
          const safeRadius = Math.min(radius, w / 4, h / 4, d / 4);
          const mesh = new T.Mesh(
            safeRadius > 0.035
              ? new RoundedBoxGeometry(w, h, d, 1, safeRadius)
              : new T.BoxGeometry(w, h, d),
            mat,
          );
          mesh.position.set(x, y, z);
          mesh.castShadow = renderer.shadowMap.enabled;
          mesh.receiveShadow = renderer.shadowMap.enabled;
          group.add(mesh);
          return mesh;
        }
        const body = part(0, [0, -0.75, 0], [0, 0, 0], [-0.08, 0.12, -0.04]);
        block(body, 5.9, 0.28, 4.82, 0, -1.58, 0, darkWood);
        block(body, 5.9, 2.64, 0.24, 0, -0.12, 2.29, darkWood);
        block(body, 5.9, 2.64, 0.24, 0, -0.12, -2.29, darkWood);
        block(body, 0.24, 2.64, 4.34, -2.83, -0.12, 0, darkWood);
        block(body, 0.24, 2.64, 4.34, 2.83, -0.12, 0, darkWood);
        block(body, 5.38, 0.075, 4.04, 0, -1.39, 0, felt, 0.025);
        // Inner ledge, feet and stepped corner joinery follow the sold box more closely.
        block(body, 5.46, 0.1, 0.13, 0, 1.12, 2.06, carvedWood, 0.025);
        block(body, 5.46, 0.1, 0.13, 0, 1.12, -2.06, carvedWood, 0.025);
        block(body, 0.13, 0.1, 4.0, -2.66, 1.12, 0, carvedWood, 0.025);
        block(body, 0.13, 0.1, 4.0, 2.66, 1.12, 0, carvedWood, 0.025);
        for (const x of [-2.47, 2.47])
          for (const z of [-1.86, 1.86]) {
            const foot = new T.Mesh(new T.CylinderGeometry(0.2, 0.23, 0.18, 18), darkWood);
            foot.position.set(x, -1.75, z);
            foot.castShadow = renderer.shadowMap.enabled;
            body.add(foot);
          }
        for (const z of [-1, 1])
          for (const side of [-1, 1])
            for (let y = 0; y < 5; y++)
              block(
                body,
                0.32,
                0.23,
                0.035,
                side * 2.55,
                -1.2 + y * 0.5,
                z * 2.42,
                carvedWood,
                0.015,
              );

        const panel = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
        const loader = new T.TextureLoader();
        function photograph(material: import("three").MeshStandardMaterial, url: string) {
          loader.load(url, (map) => {
            if (disposed) {
              map.dispose();
              return;
            }
            map.colorSpace = T.SRGBColorSpace;
            map.anisotropy = texture.anisotropy;
            textures.push(map);
            material.map = map;
            material.needsUpdate = true;
            request();
          });
        }
        photograph(panel, "/atelier/kitten-0.jpg");
        for (let side = 0; side < 4; side++) {
          const front = side % 2 === 0;
          const face = new T.Mesh(new T.PlaneGeometry(front ? 5.84 : 4.77, 2.58), panel);
          face.rotation.y = (side * Math.PI) / 2;
          face.position.set(
            Math.sin(face.rotation.y) * 2.96,
            -0.12,
            Math.cos(face.rotation.y) * 2.42,
          );
          body.add(face);
        }
        const mechanism = part(0.2, [0, 6, 0], [0, -0.75, 0], [0.12, -0.18, 0.07]);
        block(mechanism, 4.65, 0.16, 2.9, 0, 0, 0, steel, 0.04);
        block(mechanism, 4.25, 0.065, 2.5, 0, 0.115, 0, shadow, 0.02);
        const cylinder = new T.Mesh(new T.CylinderGeometry(0.43, 0.43, 3.8, 32), brass);
        cylinder.rotation.z = Math.PI / 2;
        cylinder.position.set(0, 0.62, -0.45);
        cylinder.castShadow = renderer.shadowMap.enabled;
        mechanism.add(cylinder);
        for (const x of [-1.97, 2.12]) {
          block(mechanism, 0.15, 0.59, 0.48, x, 0.42, -0.45, steel, 0.05);
          const bearing = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 0.19, 16), brass);
          bearing.rotation.z = Math.PI / 2;
          bearing.position.set(x, 0.62, -0.45);
          mechanism.add(bearing);
        }
        for (let i = 0; i < 18; i++) {
          const tineLength = 1.37 - (i / 17) * 0.38;
          const tine = block(
            mechanism,
            0.12,
            0.045,
            tineLength,
            -1.75 + i * 0.205,
            0.28,
            1.25 - tineLength / 2,
            steel,
            0.012,
          );
          tine.rotation.x = -0.1;
        }
        block(mechanism, 4.12, 0.12, 0.22, 0, 0.33, 1.25, steel, 0.035);
        for (let i = 0; i < 42; i++) {
          const pin = new T.Mesh(new T.SphereGeometry(0.036, 5, 4), steel);
          const a = i * 2.399;
          pin.position.set(Math.sin(a) * 0.448, -1.72 + (i % 18) * 0.2, Math.cos(a) * 0.448);
          cylinder.add(pin);
        }
        for (const x of [-2.15, 2.15])
          for (const z of [-1.2, 1.2]) {
            const screw = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.09, 12), brass);
            screw.position.set(x, 0.14, z);
            mechanism.add(screw);
            block(mechanism, 0.135, 0.008, 0.018, x, 0.188, z, shadow, 0);
          }

        function addGear(x: number, z: number, radius: number, teeth: number) {
          const gear = new T.Group();
          gear.position.set(x, 0.62, z);
          gear.rotation.z = Math.PI / 2;
          const ring = new T.Mesh(new T.TorusGeometry(radius, 0.075, 8, 28), brass);
          ring.rotation.x = Math.PI / 2;
          ring.castShadow = renderer.shadowMap.enabled;
          gear.add(ring);
          for (let i = 0; i < teeth; i++) {
            const tooth = block(
              gear,
              0.14,
              0.12,
              0.22,
              Math.cos((i / teeth) * Math.PI * 2) * radius,
              0,
              Math.sin((i / teeth) * Math.PI * 2) * radius,
              brass,
              0.018,
            );
            tooth.rotation.y = -(i / teeth) * Math.PI * 2;
          }
          for (let i = 0; i < 4; i++) {
            const spoke = block(gear, radius * 1.55, 0.055, 0.075, 0, 0, 0, brass, 0.015);
            spoke.rotation.y = (i / 4) * Math.PI;
          }
          const hub = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 0.16, 14), steel);
          hub.position.y = 0.02;
          gear.add(hub);
          mechanism.add(gear);
          return gear;
        }
        addGear(1.96, -0.45, 0.39, 12);
        addGear(1.96, 0.22, 0.26, 9);

        const lid = part(0.4, [0, 6, -4], [0, 1.22, -2.25], [-0.16, 0.1, 0.05]);
        const lidPivot = new T.Group();
        lid.add(lidPivot);
        block(lidPivot, 5.92, 0.2, 4.65, 0, 0, 2.26, darkWood);
        block(lidPivot, 5.71, 0.052, 4.36, 0, -0.126, 2.26, carvedWood, 0.028);
        block(lidPivot, 5.52, 0.027, 4.11, 0, -0.165, 2.26, felt, 0.018);
        for (const x of [-1.72, 1.72]) {
          block(lidPivot, 0.62, 0.15, 0.44, x, 0.04, 0, brass, 0.035);
          const hingePin = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 0.82, 16), steel);
          hingePin.rotation.z = Math.PI / 2;
          hingePin.position.set(x, 0.1, 0);
          lidPivot.add(hingePin);
        }

        const illustration = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.67 });
        photograph(illustration, "/atelier/kitten-1.jpg");
        const artPlate = new T.Mesh(new T.PlaneGeometry(5.48, 4.05), illustration);
        // The logo lives on the inner face. FrontSide + this rotation prevents mirrored text when opened.
        artPlate.rotation.x = Math.PI / 2;
        artPlate.position.set(0, -0.184, 2.26);
        lidPivot.add(artPlate);

        const crank = part(0.6, [7, 0, 0], [3.02, -0.03, -0.45], [0, 0.45, -0.2]);
        const axle = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.75, 14), steel);
        axle.rotation.z = Math.PI / 2;
        axle.position.x = 0.25;
        crank.add(axle);
        const crankPivot = new T.Group();
        crankPivot.position.x = 0.6;
        crank.add(crankPivot);
        block(crankPivot, 0.13, 0.8, 0.13, 0, 0.35, 0, steel);
        const grip = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.58, 18), steel);
        grip.rotation.z = Math.PI / 2;
        grip.position.set(0.22, 0.72, 0);
        grip.castShadow = renderer.shadowMap.enabled;
        crankPivot.add(grip);

        // Batch rigid parts by material in their own local coordinate system.
        function batch(group: import("three").Group, except?: import("three").Object3D) {
          group.updateWorldMatrix(true, true);
          const inverse = group.matrixWorld.clone().invert();
          const buckets = new Map<import("three").Material, import("three").BufferGeometry[]>();
          for (const child of [...group.children]) {
            if (child === except) continue;
            child.traverse((obj) => {
              if (!(obj instanceof T.Mesh)) return;
              const geometry = obj.geometry.index
                ? obj.geometry.toNonIndexed()
                : obj.geometry.clone();
              geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, obj.matrixWorld));
              const bucket = buckets.get(obj.material) ?? [];
              bucket.push(geometry);
              buckets.set(obj.material, bucket);
              obj.geometry.dispose();
            });
            group.remove(child);
          }
          for (const [material, geometries] of buckets) {
            const combined = mergeGeometries(geometries);
            group.add(new T.Mesh(combined, material));
            geometries.forEach((g) => g.dispose());
          }
        }
        batch(body);
        batch(mechanism);
        batch(lidPivot);
        batch(crankPivot, grip);
        batch(crank, crankPivot);

        let raf = 0,
          last = -1,
          inView = true;
        let lastFrame = 0,
          angle = 0,
          wasAssembled = false,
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
          if (moving.current && time - lastFrame < 1000 / 30) {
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
            const t = Math.max(0, Math.min(1, (p - item.at) / 0.17));
            const eased = t * t * (3 - 2 * t);
            item.group.position.lerpVectors(item.from, item.to, eased);
            item.group.rotation.set(
              item.rotation.x * (1 - eased),
              item.rotation.y * (1 - eased),
              item.rotation.z * (1 - eased),
            );
            item.group.visible = p >= item.at - 0.025;
          }
          lidPivot.rotation.x = -Math.min(1, Math.max(0, (p - 0.48) / 0.22)) * 1.85;
          const complete = p >= 0.77;
          if (complete !== wasAssembled) {
            wasAssembled = complete;
            setAssembled(complete);
            if (!complete) stop();
          }
          if (complete && moving.current) angle += elapsed * Math.PI * 0.7;
          crankPivot.rotation.x = angle;
          currentPointerX += (pointerX - currentPointerX) * 0.07;
          currentPointerY += (pointerY - currentPointerY) * 0.07;
          model.rotation.y = -0.15 + p * 0.38 + currentPointerX * 0.12;
          model.rotation.x = currentPointerY * 0.045;
          const w = holder!.clientWidth,
            h = holder!.clientHeight;
          if (
            renderer.domElement.width !== Math.floor(w * renderer.getPixelRatio()) ||
            renderer.domElement.height !== Math.floor(h * renderer.getPixelRatio())
          ) {
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
          }
          const compact = w < 680;
          camera.position.set(
            (compact ? 14.8 : 13.1) - p * (compact ? 0.25 : 0.8) + currentPointerX * 0.22,
            (compact ? 13 : 13.2) - p * 0.42 - currentPointerY * 0.18,
            (compact ? 19 : 15.7) - p * (compact ? 0.5 : 1.15),
          );
          camera.lookAt(0, 0.25 + p * 1.15, 0);
          renderer.render(scene, camera);
          if (hotspot.current) {
            grip.getWorldPosition(crankPosition).project(camera);
            hotspot.current.style.left = `${(crankPosition.x * 0.5 + 0.5) * w}px`;
            hotspot.current.style.top = `${(-crankPosition.y * 0.5 + 0.5) * h}px`;
            hotspot.current.style.visibility = complete ? "visible" : "hidden";
          }
          if (((moving.current && complete) || progress !== target) && !raf)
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
          textures.push(texture);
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
          textures.forEach((t) => t.dispose());
          renderer.dispose();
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
  }, [reduced, failed, moving, wake, stop]);
  const fallback = failed || reduced;
  useEffect(() => {
    const section = root.current;
    if (!section || !failed || reduced) return;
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
  }, [failed, reduced]);
  const interactive = fallback ? stage >= 3 : assembled;
  const active = playback.phase !== "idle";
  const action = active ? "Oprește melodia" : "Învârte manivela";
  return (
    <section
      ref={root}
      id="constructie"
      className={`assembly-story ${reduced ? "assembly-story--static" : ""} ${interactive ? "assembly-story--interactive" : ""}`}
      data-stage={stage}
      aria-label="Cum se construiește o cutiuță muzicală"
    >
      <div className="assembly-sticky">
        <div className="assembly-stage" ref={visibleStage}>
          <div className="assembly-stage-aurora" aria-hidden>
            <i />
            <i />
            <i />
          </div>
          <div
            ref={canvas}
            className="assembly-canvas"
            aria-hidden
            style={{ visibility: fallback ? "hidden" : "visible" }}
          />
          <div className="assembly-stage-grid" aria-hidden />
          <div className="assembly-stage-index" aria-hidden>
            <span>{String(stage + 1).padStart(2, "0")}</span>
            <i />
            <small>{steps[stage].label}</small>
          </div>
          {(!ready || fallback) && (
            <img
              className="assembly-photo"
              src={`/produse/kitten/${[1, 3, 2, 4, 1][stage]}.webp`}
              alt="Detaliu al cutiuței muzicale din lemn"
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
              aria-label={action}
              aria-pressed={active}
              aria-describedby="assembly-hint"
              title={action}
            >
              <span className="sr-only">{action}</span>
            </button>
          )}
        </div>
        <div className="assembly-copy">
          <p className="scene-eyebrow">
            {String(stage + 1).padStart(2, "0")} / 05 · {steps[stage].label}
          </p>
          <h2>{steps[stage].title}</h2>
          <p>{steps[stage].detail}</p>
          <div className="assembly-facts" aria-label={`Detalii: ${steps[stage].label}`}>
            {steps[stage].facts.map((fact) => (
              <span key={fact}>{fact}</span>
            ))}
          </div>
          {interactive && (
            <div className="assembly-interaction">
              <p id="assembly-hint">
                {playback.track
                  ? "Apasă manivela. Ascultă povestea."
                  : "Fragmentul audio este momentan indisponibil."}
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
                {playback.phase === "loading" ? "Se pregătește melodia…" : action}
              </button>
              <span role="status" className="assembly-audio-status">
                {playback.error ||
                  (playback.phase === "playing" && playback.track
                    ? "Melodia se aude. Apasă din nou pentru oprire."
                    : "")}
              </span>
            </div>
          )}
          <div className="assembly-chapters">
            {steps.map((s, i) => (
              <button
                key={s.label}
                aria-label={`Etapa ${i + 1}: ${s.label}`}
                aria-current={i === stage ? "step" : undefined}
                onClick={() => {
                  if (reduced) setStage(i);
                  else if (root.current)
                    window.scrollTo({
                      top:
                        scrollY +
                        root.current.getBoundingClientRect().top +
                        (root.current.offsetHeight - innerHeight) * ((i + 0.82) / 5),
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
              Alege-ți cutiuța
              <ArrowUpRight size={16} />
            </Link>
          )}
        </div>
      </div>
      <audio
        ref={playback.audio}
        src={playback.track?.url}
        preload="metadata"
        onPlaying={playback.playing}
        onWaiting={playback.waiting}

        onEnded={playback.next}
        onError={playback.failed}
      />
    </section>
  );
}
