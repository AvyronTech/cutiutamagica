import qrcode from "qrcode-generator";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { WorkshopBody } from "@/lib/workshop";

export const views = [
  "Ansamblu",
  "Interior",
  "Exterior",
  "Mecanism",
  "Lateral",
  "Dedesubt",
] as const;
export type View = (typeof views)[number];

function grain() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f2e7d7";
  ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 420; i++) {
    ctx.strokeStyle = i % 4 ? "rgba(96,56,25,.07)" : "rgba(91,45,20,.14)";
    ctx.lineWidth = i % 6 === 0 ? 1.5 : 0.65;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 8) {
      const y = ((i * 79) % 260) + Math.sin(x / 90 + i) * 1.5 + Math.sin(x / 58 + i / 3) * 1.4;
      if (x) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
export function createWorkshopModel(
  host: HTMLElement,
  body: WorkshopBody,
  context: WebGL2RenderingContext,
  lost: () => void,
) {
  const p = body.profile,
    w = p.width,
    d = p.depth,
    h = p.height - p.lid,
    t = p.wall;
  const renderer = new T.WebGLRenderer({
    canvas: context.canvas as HTMLCanvasElement,
    context,
    antialias: true,
    alpha: false,
    powerPreference: "low-power",
  });
  const canvas = renderer.domElement;
  canvas.setAttribute(
    "aria-label",
    "Modelează perspectiva prin glisare sau folosește butoanele de vedere.",
  );
  canvas.setAttribute("role", "img");
  host.appendChild(canvas);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, innerWidth < 700 ? 1.45 : 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  scene.background = new T.Color("#e7e1d7");
  const lightingRequest = new AbortController();
  scene.environmentIntensity = 0.75;
  const max = Math.max(w, d, h);
  const camera = new T.PerspectiveCamera(36, 1, max * 0.01, max * 20);
  const controls = new OrbitControls(camera, canvas);
  controls.minDistance = max * 0.85;
  controls.maxDistance = max * 4.5;
  controls.enablePan = true;
  controls.maxTargetRadius = max * 0.65;
  controls.cursor.set(0, h * 0.75, 0);
  const geos = new Set<T.BufferGeometry>(),
    mats = new Set<T.Material>(),
    textures = new Set<T.Texture>();
  const woodMap = grain();
  textures.add(woodMap);
  const material = (
    color: T.ColorRepresentation,
    roughness: number,
    metalness = 0,
    map: T.Texture | null = null,
  ) => {
    const mat = new T.MeshStandardMaterial({ color, roughness, metalness, map });
    mats.add(mat);
    return mat;
  };
  const wood = material(p.tone, p.roughness ?? 0.62, 0, woodMap),
    edge = material(new T.Color(p.tone).multiplyScalar(0.56), 0.75, 0, woodMap);
  const steel = material(0xc0c6c6, 0.25, 0.93),
    brass = material(0xab8860, 0.32, 0.84),
    dark = material(0x484441, 0.42, 0.78);
  const base = new T.Group();
  scene.add(base);
  const mesh = (
    parent: T.Object3D,
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
  ) => {
    const o = new T.Mesh(g, m);
    geos.add(g);
    o.position.set(x, y, z);
    parent.add(o);
    o.castShadow = true;
    o.receiveShadow = true;
    return o;
  };
  const box = (
    parent: T.Object3D,
    m: T.Material,
    a: number,
    b: number,
    c: number,
    x: number,
    y: number,
    z: number,
  ) =>
    mesh(
      parent,
      m === wood && (p.corners ?? 0.48) > 0
        ? new RoundedBoxGeometry(a, b, c, 2, Math.min(p.corners ?? 0.48, a / 4, b / 4, c / 4))
        : new T.BoxGeometry(a, b, c),
      m,
      x,
      y,
      z,
    );
  const cylinder = (
    parent: T.Object3D,
    m: T.Material,
    r: number,
    length: number,
    x: number,
    y: number,
    z: number,
    ax: "x" | "y" | "z" = "y",
  ) => {
    const o = mesh(parent, new T.CylinderGeometry(r, r, length, 24), m, x, y, z);
    if (ax === "x") o.rotation.z = Math.PI / 2;
    if (ax === "z") o.rotation.x = Math.PI / 2;
    return o;
  };
  box(base, wood, w, t, d, 0, t / 2, 0);
  for (const s of [-1, 1]) {
    box(base, wood, w, h - t, t, 0, (h + t) / 2, (s * (d - t)) / 2);
    box(base, wood, t, h - t, d - 2 * t, (s * (w - t)) / 2, (h + t) / 2, 0);
    for (const z of [-1, 1])
      for (let i = 0; i < 5; i += 2)
        box(
          base,
          edge,
          t + 0.12,
          (h - t) / 5,
          t + 0.12,
          (s * (w - t)) / 2,
          t + ((i + 0.5) * (h - t)) / 5,
          (z * (d - t)) / 2,
        );
  }
  const engraved = material(0xffffff, 0.82);
  new T.TextureLoader().load(`/atelier/${body.slug}-0.jpg`, (map) => {
    if (disposed) {
      map.dispose();
      return;
    }
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    textures.add(map);
    engraved.map = map;
    engraved.needsUpdate = true;
    invalidate();
  });
  for (let i = 0; i < 4; i++) {
    const front = i % 2 === 0;
    const panel = mesh(
      base,
      new T.PlaneGeometry((front ? w : d) - 2 * t, h - t),
      engraved,
      Math.sin((i * Math.PI) / 2) * (w / 2 + 0.03),
      (h + t) / 2,
      Math.cos((i * Math.PI) / 2) * (d / 2 + 0.03),
    );
    panel.rotation.y = (i * Math.PI) / 2;
  }
  const lid = new T.Group();
  lid.position.set(0, h, -d / 2);
  base.add(lid);
  box(lid, wood, w, p.lid, d, 0, p.lid / 2, d / 2);
  const art = (outer: boolean) => {
    const m = material(0xffffff, 0.84);
    const g = new T.PlaneGeometry(outer ? p.outerWidth : w, outer ? p.outerDepth : d);
    const o = mesh(lid, g, m, 0, outer ? p.lid + 0.08 : -0.08, d / 2);
    o.rotation.x = outer ? -Math.PI / 2 : Math.PI / 2;
    o.visible = false;
    return o;
  };
  const faces = { inside: art(false), outside: art(true) };
  for (const x of [-w * 0.3, w * 0.3]) {
    cylinder(base, brass, t * 0.52, w * 0.16, x, h, -d / 2, "x");
    for (const side of [-1, 1]) {
      box(base, brass, w * 0.055, h * 0.19, 0.65, x + side * w * 0.03, h * 0.91, -d / 2 - 0.2);
      cylinder(base, dark, t * 0.24, 0.8, x + side * w * 0.03, h * 0.87, -d / 2 - 0.6, "z");
    }
  }
  const mount = h * 0.44;
  box(base, dark, w * 0.74, t * 0.7, d * 0.64, 0, mount, 0);
  const barrel = new T.Group();
  base.add(barrel);
  barrel.position.set(0, mount + d * 0.15, -d * 0.1);
  cylinder(barrel, brass, d * 0.126, w * 0.47, 0, 0, 0, "x");
  for (let i = 0; i < 74; i++) {
    const a = i * 2.39996;
    box(
      barrel,
      steel,
      0.48,
      0.75,
      0.75,
      (((i * 37) % 77) / 77 - 0.5) * w * 0.45,
      Math.sin(a) * d * 0.126,
      Math.cos(a) * d * 0.126,
    );
  }
  for (const x of [-1, 1]) {
    box(base, steel, t * 1.1, d * 0.22, d * 0.24, x * w * 0.275, mount + d * 0.1, -d * 0.1);
    cylinder(base, brass, t * 0.6, t * 0.45, x * w * 0.275, mount + d * 0.22, -d * 0.1);
  }
  for (let i = 0; i < 18; i++) {
    const blade = box(
      base,
      steel,
      w * 0.023,
      0.7,
      d * (0.24 + i * 0.003),
      (i - 8.5) * w * 0.026,
      mount + d * 0.14,
      d * 0.115,
    );
    blade.rotation.x = 0.16;
  }
  box(base, steel, w * 0.53, t * 0.66, d * 0.095, 0, mount + d * 0.12, d * 0.24);
  for (const x of [-w * 0.2, w * 0.2])
    cylinder(base, dark, t * 0.46, t * 0.23, x, mount + d * 0.12 + t * 0.39, d * 0.24);
  const drive = new T.Group();
  base.add(drive);
  for (const part of base.children.slice(
    base.children.indexOf(barrel),
    base.children.indexOf(drive),
  ))
    drive.add(part);
  drive.rotation.y = -Math.PI / 2;
  for (let i = 0; i < 24; i++) {
    const angle = (i * Math.PI) / 12;
    const tooth = box(
      barrel,
      steel,
      0.95,
      0.8,
      1.15,
      w * 0.245,
      Math.sin(angle) * d * 0.145,
      Math.cos(angle) * d * 0.145,
    );
    tooth.rotation.x = -angle;
  }
  cylinder(barrel, steel, d * 0.14, 1.1, w * 0.245, 0, 0, "x");
  cylinder(barrel, steel, t * 0.45, w * 0.66, 0, 0, 0, "x");
  const shaftZ = w * 0.245;
  cylinder(base, steel, t * 0.36, w * 0.8, w * 0.1, mount + d * 0.27, shaftZ, "x");
  const thread = Array.from(
    { length: 97 },
    (_, i) =>
      new T.Vector3(
        (i / 96 - 0.5) * w * 0.18,
        Math.cos((i * Math.PI) / 8) * t * 0.55,
        Math.sin((i * Math.PI) / 8) * t * 0.55,
      ),
  );
  mesh(
    base,
    new T.TubeGeometry(new T.CatmullRomCurve3(thread), 96, t * 0.12, 5, false),
    steel,
    d * 0.1,
    mount + d * 0.27,
    shaftZ,
  );
  const crank = new T.Group();
  crank.position.set(w / 2, mount + d * 0.27, shaftZ);
  base.add(crank);
  cylinder(crank, steel, t * 0.4, w * 0.16, w * 0.075, 0, 0, "x");
  box(crank, steel, t * 0.75, h * 0.44, t * 0.75, w * 0.15, h * 0.2, 0);
  cylinder(crank, steel, t * 0.85, w * 0.13, w * 0.215, h * 0.405, 0, "x");
  if (p.crankSide === "left") {
    crank.position.x = -w / 2;
    crank.rotation.y = Math.PI;
  }
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 480;
  labelCanvas.height = 240;
  const lc = labelCanvas.getContext("2d")!;
  lc.fillStyle = "#fbf8ee";
  lc.fillRect(0, 0, 480, 240);
  const qr = qrcode(0, "M");
  qr.addData("https://cutiutamagica.eu/");
  qr.make();
  const count = qr.getModuleCount();
  lc.fillStyle = "#282421";
  for (let y = 0; y < count; y++)
    for (let x = 0; x < count; x++) if (qr.isDark(y, x)) lc.fillRect(26 + x * 5, 45 + y * 5, 5, 5);
  lc.font = "bold 34px Georgia";
  lc.fillText("Cutiuța Magică", 195, 105, 260);
  lc.font = "21px Georgia";
  lc.fillText("cutiutamagica.eu", 195, 155, 255);
  const mark = new T.CanvasTexture(labelCanvas);
  mark.colorSpace = T.SRGBColorSpace;
  textures.add(mark);
  const plate = mesh(
    base,
    new T.PlaneGeometry(
      Math.min(p.labelWidth ?? w * 0.68, w * 0.9),
      Math.min(p.labelHeight ?? d * 0.42, d * 0.9),
    ),
    material(0xffffff, 0.8, 0, mark),
    0,
    -0.08,
    0,
  );
  plate.rotation.x = Math.PI / 2;
  const light = new T.DirectionalLight(0xfff1de, 3.3);
  light.position.set(-max, max * 2, max);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, {
    left: -max,
    right: max,
    top: max,
    bottom: -max,
    near: 1,
    far: max * 6,
  });
  light.shadow.normalBias = 0.09;
  scene.add(light);
  scene.add(new T.HemisphereLight(0xfff9ea, 0x897964, 1.3));
  const floor = mesh(
    scene,
    new T.PlaneGeometry(max * 25, max * 25),
    material(0xdad1c3, 0.95),
    0,
    -0.7,
    0,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  let lidFrom = 0,
    lidTo = 0,
    lidStart = 0;
  const startEye = new T.Vector3(),
    endEye = new T.Vector3(),
    startTarget = new T.Vector3(),
    endTarget = new T.Vector3();
  let cameraStart: number | null = null,
    hasView = false;
  controls.addEventListener("start", () => {
    cameraStart = null;
  });
  let playing = false,
    visible = false,
    disposed = false,
    frame = 0,
    last = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const render = (now: number) => {
    frame = 0;
    if (disposed || !visible || document.hidden) return;
    if (playing && !reduced.matches) {
      const step = Math.min((now - last) / 1000, 0.05) * 2;
      crank.rotation.x += step;
      barrel.rotation.x += step * 0.4;
    }
    const u = reduced.matches ? 1 : Math.min(1, Math.max(0, (now - lidStart) / 1050));
    lid.rotation.x = lidFrom + (lidTo - lidFrom) * u * u * (3 - 2 * u);
    if (u < 1) invalidate();
    if (cameraStart !== null) {
      const f = reduced.matches ? 1 : Math.min(1, Math.max(0, (now - cameraStart) / 900)),
        eased = f * f * (3 - 2 * f);
      controls.target.lerpVectors(startTarget, endTarget, eased);
      camera.position.lerpVectors(startEye, endEye, eased);
      if (f < 1) invalidate();
      else cameraStart = null;
    }
    last = now;
    controls.update();
    renderer.render(scene, camera);
    if (playing && !reduced.matches) invalidate();
  };
  function invalidate() {
    if (!frame && !disposed && visible && !document.hidden) frame = requestAnimationFrame(render);
  }
  function open(on: boolean) {
    lidFrom = lid.rotation.x;
    lidTo = on ? (-p.opening * Math.PI) / 180 : 0;
    lidStart = performance.now();
    invalidate();
  }
  function view(v: View) {
    const positions: Record<View, number[]> = {
      Ansamblu: [1, 0.91, 1.42],
      Interior: [0, 1.17, 1.45],
      Exterior: [0.22, 1.8, 0.72],
      Mecanism: [0.4, 1.37, 0.68],
      Lateral: [1.92, 0.35, 0.04],
      Dedesubt: [0.38, -1.7, 0.6],
    };
    const [x, y, z] = positions[v];
    floor.visible = v !== "Dedesubt";
    endTarget.set(0, h * (v === "Dedesubt" ? 0.2 : v === "Mecanism" ? 0.47 : 0.87), 0);
    endEye
      .copy(endTarget)
      .add(new T.Vector3(x, y, z).multiplyScalar(max * (v === "Ansamblu" ? 1.6 : 1.25)));
    if (!hasView || reduced.matches) {
      camera.position.copy(endEye);
      controls.target.copy(endTarget);
      hasView = true;
    } else {
      startEye.copy(camera.position);
      startTarget.copy(controls.target);
      cameraStart = performance.now();
    }
    controls.update();
    invalidate();
  }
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
    if (width !== 336 || height !== 256 || bytes.byteLength !== 4 + width * height * 8) return;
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
    invalidate();
  }
  void loadLighting().catch(() => {
    /* Direct studio lights remain available. */
  });
  const resize = new ResizeObserver(() => {
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    invalidate();
  });
  resize.observe(host);
  const observer = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    invalidate();
  });
  observer.observe(host);
  controls.addEventListener("change", invalidate);
  document.addEventListener("visibilitychange", invalidate);
  reduced.addEventListener("change", invalidate);
  const onLost = (event: Event) => {
    event.preventDefault();
    lost();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  open(true);
  view("Ansamblu");
  const pending = { inside: 0, outside: 0 };
  function texture(side: keyof typeof faces, url: string | null) {
    const token = ++pending[side],
      face = faces[side],
      m = face.material as T.MeshStandardMaterial;
    if (m.map) {
      textures.delete(m.map);
      m.map.dispose();
      m.map = null;
    }
    face.visible = false;
    invalidate();
    if (!url) return;
    new T.TextureLoader().load(
      url,
      (map) => {
        if (disposed || token !== pending[side]) {
          map.dispose();
          return;
        }
        const panelRatio = side === "inside" ? w / d : p.outerWidth / p.outerDepth;
        const imageRatio = map.image.width / map.image.height;
        map.repeat.set(Math.min(1, panelRatio / imageRatio), Math.min(1, imageRatio / panelRatio));
        map.offset.set((1 - map.repeat.x) / 2, (1 - map.repeat.y) / 2);
        map.colorSpace = T.SRGBColorSpace;
        map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        textures.add(map);
        m.map = map;
        m.needsUpdate = true;
        face.visible = true;
        invalidate();
      },
      undefined,
      () => {},
    );
  }
  return {
    view,
    open,
    texture,
    play(on: boolean) {
      playing = on;
      invalidate();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      controls.dispose();
      document.removeEventListener("visibilitychange", invalidate);
      reduced.removeEventListener("change", invalidate);
      canvas.removeEventListener("webglcontextlost", onLost);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      lightingRequest.abort();
      light.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
