import { createStoryStudio } from "./story-studio";
import { currentVisualEffectsTier } from "@/lib/visual-performance";
import { catalogMovement, crankRod, shaft } from "../music-box/catalog-movement";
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
  accessibleLabel = "Modelează perspectiva prin glisare sau folosește butoanele de vedere.",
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
    alpha: true,
    powerPreference: "low-power",
  });
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-label", accessibleLabel);
  canvas.setAttribute("role", "img");
  host.appendChild(canvas);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, innerWidth < 700 ? 1.45 : 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const tableScene = new T.Scene();
  renderer.autoClear = false;
  const lightingRequest = new AbortController();
  scene.environmentIntensity = 0.62;
  const max = Math.max(w, d, h);
  const verticalFov = 34;
  const camera = new T.PerspectiveCamera(verticalFov, 1, max * 0.01, max * 20);
  // Use one display table in both finishes, even when the box's dimensions change.
  const tableScale = 64;
  const tableCamera = new T.PerspectiveCamera(verticalFov, 1, tableScale * 0.01, tableScale * 20);
  const tableFocus = tableScale * 0.48;
  tableCamera.position.set(tableScale * 1.88, tableFocus + tableScale * 1.96, tableScale * 2.84);
  tableCamera.lookAt(0, tableFocus, 0);
  const inspectionCamera = new T.PerspectiveCamera();
  const controls = new OrbitControls(inspectionCamera, canvas);
  controls.minDistance = max * 1.08;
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
  wood.bumpMap = woodMap;
  wood.bumpScale = 0.028;
  const steel = material(0xc0c6c6, 0.25, 0.93),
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
  const wallHeight = h - t;
  const frontSpan = w - 2 * t;
  const sideSpan = d - 2 * t;
  const midY = t + wallHeight / 2;
  const laserEdge = material(new T.Color(p.tone).multiplyScalar(0.66), 0.77, 0, woodMap);
  laserEdge.bumpMap = woodMap;
  laserEdge.bumpScale = 0.016;
  // The bottom panel seats against the walls; each joint is flush with both outside faces.
  box(base, wood, w, t, d, 0, t / 2, 0);
  const fingers = 6;
  const fingerHeight = wallHeight / fingers;
  for (const side of [-1, 1]) {
    box(base, wood, frontSpan, wallHeight, t, 0, midY, (side * (d - t)) / 2);
    box(base, wood, t, wallHeight, sideSpan, (side * (w - t)) / 2, midY, 0);
    for (const corner of [-1, 1]) {
      for (let row = 0; row < fingers; row++) {
        const fromFront = row % 2 === 0;
        box(
          base,
          fromFront ? wood : laserEdge,
          fromFront ? t : t - 0.045,
          fingerHeight - Math.min(0.025, fingerHeight * 0.1),
          fromFront ? t - 0.045 : t,
          (side * (w - t)) / 2,
          t + (row + 0.5) * fingerHeight,
          (corner * (d - t)) / 2,
        );
      }
    }
  }
  const loader = new T.TextureLoader();
  const catalogSlug = body.slug === "kitten" || body.slug === "sunshine" ? body.slug : null;
  if (catalogSlug) {
    // Use the flat catalog motif at the same scale on the photographed faces. The old
    // lateral close-up included background, perspective skew and part of the crank.
    loader.load(`/atelier/${catalogSlug}-0.jpg`, (map) => {
      if (disposed) {
        map.dispose();
        return;
      }
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      textures.add(map);
      const engraved = material(0xf4eadc, catalogSlug === "sunshine" ? 0.66 : 0.76, 0, map);
      engraved.bumpMap = map;
      engraved.bumpScale = 0.018;
      const patternRatio = map.image.width / map.image.height;
      for (const { span, x, z, turn } of [
        { span: frontSpan, x: 0, z: d / 2 + 0.012, turn: 0 },
        { span: sideSpan, x: w / 2 + 0.012, z: 0, turn: Math.PI / 2 },
      ]) {
        const height = wallHeight - Math.min(0.45, wallHeight * 0.1);
        const width = span - Math.min(0.32, span * 0.1);
        const geo = new T.PlaneGeometry(width, height);
        const uv = geo.getAttribute("uv");
        const ratio = width / height / patternRatio;
        const sx = Math.min(1, ratio);
        const sy = Math.min(1, 1 / ratio);
        for (let i = 0; i < uv.count; i++) {
          uv.setXY(i, (uv.getX(i) - 0.5) * sx + 0.5, (uv.getY(i) - 0.5) * sy + 0.5);
        }
        const panel = mesh(base, geo, engraved, x, midY, z);
        panel.rotation.y = turn;
        panel.castShadow = false;
      }
      invalidate();
    });
  }
  // The short axle ends sit inside the rear wooden ears visible in the catalog.
  const hingeY = h + p.lid / 2;
  const hingeZ = -d / 2 + t;
  const insetWidth = w - 2 * t;
  const lidWidth = insetWidth - Math.min(insetWidth * 0.1, 0.35);
  const lidDepth = d / 2 - hingeZ - 0.35;
  const printableArea = (width: number, depth: number) => {
    const fit = Math.min(1, lidWidth / width, lidDepth / depth);
    return new T.PlaneGeometry(width * fit, depth * fit);
  };
  const lid = new T.Group();
  lid.position.set(0, hingeY, hingeZ);
  base.add(lid);
  box(lid, wood, lidWidth, p.lid, lidDepth, 0, 0, lidDepth / 2);
  const art = (outer: boolean) => {
    const m = new T.MeshBasicMaterial({ color: 0xf6f3ef, toneMapped: false });
    mats.add(m);
    const g = outer
      ? printableArea(p.outerWidth, p.outerDepth)
      : printableArea(p.innerWidth, p.innerDepth);
    const o = mesh(lid, g, m, 0, (outer ? 1 : -1) * (p.lid / 2 + 0.08), lidDepth / 2);
    o.rotation.x = outer ? -Math.PI / 2 : Math.PI / 2;
    o.visible = false;
    return o;
  };
  const faces = { inside: art(false), outside: art(true) };
  for (const side of [-1, 1]) {
    const ear = (side * (w - t)) / 2;
    const earWidth = t * 1.65;
    const earHeight = p.lid * 1.58;
    mesh(
      base,
      new RoundedBoxGeometry(t, earHeight, earWidth, 2, Math.min(t * 0.27, 0.8)),
      wood,
      ear,
      hingeY - p.lid * 0.22,
      hingeZ,
    );
    cylinder(base, laserEdge, Math.min(t, p.lid) * 0.28, t + 0.025, ear, hingeY, hingeZ, "x");
    cylinder(base, dark, Math.min(t, p.lid) * 0.16, t + 0.045, ear, hingeY, hingeZ, "x");
  }
  const movement = catalogMovement();
  const scale = Math.min(w / 64, d / 50);
  movement.scale.setScalar(scale);
  movement.position.y = h * 0.24;
  if (p.crankSide === "left") movement.scale.x *= -1;
  base.add(movement);
  movement.children.forEach((child) => {
    const part = child as T.Mesh<T.BufferGeometry, T.Material>;
    geos.add(part.geometry);
    mats.add(part.material);
  });
  const crank = new T.Group();
  crank.position.set(w / 2, movement.position.y + shaft.y * scale, shaft.z * scale);
  crank.scale.setScalar(scale);
  const crankWall = p.crankSide === "left" ? -w / 2 : w / 2;
  cylinder(base, laserEdge, 1.95 * scale, 0.28, crankWall, crank.position.y, crank.position.z, "x");
  cylinder(base, dark, 1.3 * scale, 0.34, crankWall, crank.position.y, crank.position.z, "x");
  base.add(crank);
  mesh(crank, crankRod(), steel, 0, 0, 0);
  cylinder(crank, steel, 1.8, 7.5, 15, -8, 0, "x");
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
  const light = new T.DirectionalLight(0xffead5, 2.18);
  light.position.set(-max, max * 2, max);
  light.castShadow = true;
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
  scene.add(new T.HemisphereLight(0xf5ebdf, 0x534633, 0.98));
  const gpuInfo = context.getExtension("WEBGL_debug_renderer_info");
  const software =
    gpuInfo &&
    /swiftshader|llvmpipe|softpipe|software/i.test(
      String(context.getParameter(gpuInfo.UNMASKED_RENDERER_WEBGL)),
    );
  const detailedStudio = currentVisualEffectsTier() === "full" && !software;
  light.shadow.mapSize.set(detailedStudio ? 1024 : 512, detailedStudio ? 1024 : 512);
  const rimLight = new T.DirectionalLight(0xffcf9f, 0.86);
  rimLight.position.set(max * 1.5, max * 1.2, -max * 2);
  scene.add(rimLight);
  const table = createStoryStudio(tableScale, detailedStudio, { geos, mats, textures });
  tableScene.add(table);
  tableScene.environmentIntensity = scene.environmentIntensity;
  const tableLight = light.clone();
  tableLight.castShadow = false;
  tableLight.position.multiplyScalar(tableScale / max);
  const tableRim = rimLight.clone();
  tableRim.position.multiplyScalar(tableScale / max);
  tableScene.add(tableLight, tableRim, new T.HemisphereLight(0xf5ebdf, 0x534633, 0.98));
  const vertical = new T.Vector3(0, 1, 0);
  const cameraTarget = new T.Vector3();
  // The glass and backdrop use a fixed composition, independent of the inspection camera.
  const roomAzimuth = Math.atan2(0.94, 1.42);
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
  controls.dampingFactor = 0.13;
  function updateMotionPreference() {
    controls.enableDamping = !reduced.matches;
    invalidate();
  }
  updateMotionPreference();
  const render = (now: number) => {
    frame = 0;
    if (disposed || !visible || document.hidden) return;
    if (playing && !reduced.matches) {
      const step = Math.min((now - last) / 1000, 0.05) * 2;
      crank.rotation.x += step;
      if (detailedStudio) renderer.shadowMap.needsUpdate = true;
    }
    const u = reduced.matches ? 1 : Math.min(1, Math.max(0, (now - lidStart) / 1050));
    const lidAngle = lidFrom + (lidTo - lidFrom) * u * u * (3 - 2 * u);
    if (lid.rotation.x !== lidAngle) {
      lid.rotation.x = lidAngle;
      renderer.shadowMap.needsUpdate = true;
    }
    if (u < 1) invalidate();
    if (cameraStart !== null) {
      const f = reduced.matches ? 1 : Math.min(1, Math.max(0, (now - cameraStart) / 900)),
        eased = f * f * (3 - 2 * f);
      controls.target.lerpVectors(startTarget, endTarget, eased);
      inspectionCamera.position.lerpVectors(startEye, endEye, eased);
      if (f < 1) invalidate();
      else cameraStart = null;
    }
    last = now;
    controls.update();
    const turn = roomAzimuth - controls.getAzimuthalAngle();
    if (base.rotation.y !== turn) {
      base.rotation.y = turn;
      renderer.shadowMap.needsUpdate = true;
    }
    camera.position.copy(inspectionCamera.position).applyAxisAngle(vertical, turn);
    cameraTarget.copy(controls.target).applyAxisAngle(vertical, turn);
    camera.lookAt(cameraTarget);
    const updateShadows = renderer.shadowMap.needsUpdate;
    renderer.clear();
    renderer.render(tableScene, tableCamera);
    renderer.clearDepth();
    renderer.shadowMap.needsUpdate = updateShadows;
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
      Ansamblu: [0.94, 0.98, 1.42],
      Interior: [0, 1.17, 1.45],
      Exterior: [0.22, 1.8, 0.72],
      Mecanism: [0.4, 1.37, 0.68],
      Lateral: [1.92, 0.35, 0.04],
      Dedesubt: [0.38, -1.7, 0.6],
    };
    const [x, y, z] = positions[v];
    endTarget.set(0, h * (v === "Dedesubt" ? 0.2 : v === "Mecanism" ? 0.47 : 0.96), 0);
    if (v === "Interior") endTarget.set(0, h + d * 0.3, -d * 0.36);
    endEye
      .copy(endTarget)
      .add(
        new T.Vector3(x, y, z).multiplyScalar(
          max * (v === "Ansamblu" ? 2 : v === "Lateral" ? 1.57 : 1.25),
        ),
      );
    if (!hasView || reduced.matches) {
      inspectionCamera.position.copy(endEye);
      controls.target.copy(endTarget);
      hasView = true;
    } else {
      startEye.copy(inspectionCamera.position);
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
    tableScene.environment = texture;
    invalidate();
  }
  void loadLighting().catch(() => {
    /* Direct studio lights remain available. */
  });
  const resize = new ResizeObserver(() => {
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // Bound GPU buffers in fullscreen; preserve detail without allocating 8K on small devices.
    const pixelBudget = detailedStudio ? 8_294_400 : 2_073_600;
    const ratio = Math.min(
      window.devicePixelRatio || 1,
      software ? 1 : innerWidth < 700 ? 1.45 : 2,
      Math.sqrt(pixelBudget / (r.width * r.height)),
    );
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    const halfAngle = T.MathUtils.degToRad(verticalFov / 2);
    camera.fov = T.MathUtils.radToDeg(
      2 * Math.atan(Math.tan(halfAngle) * Math.max(1, 0.91 / camera.aspect)),
    );
    camera.updateProjectionMatrix();
    tableCamera.aspect = camera.aspect;
    tableCamera.fov = camera.fov;
    tableCamera.updateProjectionMatrix();
    // OrbitControls uses the inspection camera's projection for pan and pinch gestures.
    inspectionCamera.aspect = camera.aspect;
    inspectionCamera.fov = camera.fov;
    inspectionCamera.updateProjectionMatrix();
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
  reduced.addEventListener("change", updateMotionPreference);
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
      m = face.material as T.MeshBasicMaterial;
    if (m.map) {
      textures.delete(m.map);
      m.map.dispose();
      m.map = null;
    }
    face.visible = false;
    invalidate();
    const source =
      url ??
      (side === "outside" && catalogSlug ? `/atelier/construction/${catalogSlug}-top.webp` : null);
    if (!source) return;
    loader.load(
      source,
      (map) => {
        if (disposed || token !== pending[side]) {
          map.dispose();
          return;
        }
        const panelRatio =
          side === "inside" ? p.innerWidth / p.innerDepth : p.outerWidth / p.outerDepth;
        const imageRatio = map.image.width / map.image.height;
        // Center-crop to the lid plane without stretching or extending its outer texels.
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
      reduced.removeEventListener("change", updateMotionPreference);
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
