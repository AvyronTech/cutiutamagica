import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { inspectProductGlb, MAX_PRODUCT_GLB_BYTES } from "@/lib/glb-safety";
export async function createProductModelEngine(
  host: HTMLElement,
  url: string,
  signal: AbortSignal,
  onLost: () => void,
) {
  const resource = new URL(url, location.href);
  if (
    resource.origin !== location.origin ||
    !/^\/(media\/|api\/v1\/admin\/media\/)/.test(resource.pathname)
  )
    throw new Error("Sursa modelului nu este permisă.");
  const response = await fetch(resource, { signal, credentials: "same-origin" });
  if (!response.ok || Number(response.headers.get("content-length") ?? 0) > MAX_PRODUCT_GLB_BYTES)
    throw new Error("Modelul 3D nu este disponibil.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Modelul 3D nu poate fi încărcat.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_PRODUCT_GLB_BYTES) {
        await reader.cancel();
        throw new Error("Modelul este prea mare.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const data = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.length;
  }
  inspectProductGlb(data.buffer);
  const gltf = await new GLTFLoader().parseAsync(data.buffer, "");
  if (signal.aborted) {
    disposeObject(gltf.scene);
    throw new DOMException("Aborted", "AbortError");
  }
  let renderer: T.WebGLRenderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
  } catch (error) {
    disposeObject(gltf.scene);
    throw error;
  }
  const maxDpr = matchMedia("(pointer:coarse)").matches ? 1.35 : 1.75;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");
  const scene = new T.Scene();
  scene.background = new T.Color("#eae4da");
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.05);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.85;
  room.dispose();
  pmrem.dispose();
  scene.add(gltf.scene);
  gltf.scene.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  const bounds = new T.Box3().setFromObject(gltf.scene),
    center = bounds.getCenter(new T.Vector3()),
    extent = bounds.getSize(new T.Vector3()).length();
  const camera = new T.PerspectiveCamera(36, 1, extent * 0.005, extent * 30);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.minDistance = extent * 0.55;
  controls.maxDistance = extent * 3.2;
  controls.target.copy(center);
  camera.position.copy(center).add(new T.Vector3(0.9, 1.15, 1.35).multiplyScalar(extent));
  controls.saveState();
  const lamp = new T.DirectionalLight("#fff1d8", 2);
  lamp.position.set(extent, extent * 2, extent);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.camera.left = -extent;
  lamp.shadow.camera.right = extent;
  lamp.shadow.camera.top = extent;
  lamp.shadow.camera.bottom = -extent;
  lamp.shadow.camera.near = 0.1;
  lamp.shadow.camera.far = extent * 8;
  lamp.shadow.bias = -0.0002;
  scene.add(lamp);
  const floor = new T.Mesh(
    new T.PlaneGeometry(extent * 6, extent * 6),
    new T.ShadowMaterial({ opacity: 0.16 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = bounds.min.y - 0.05;
  floor.receiveShadow = true;
  scene.add(floor);
  const lid = gltf.scene.getObjectByName("lid_hinge");
  let lidFrom = lid?.rotation.x ?? 0,
    lidTo = lidFrom,
    started = 0,
    frame = 0,
    visible = false,
    disposed = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function invalidate() {
    if (!frame && !disposed && visible && !document.hidden) frame = requestAnimationFrame(render);
  }
  function render(now: number) {
    frame = 0;
    if (disposed || !visible || document.hidden) return;
    const t = reduced.matches ? 1 : Math.min(1, (now - started) / 1050);
    if (lid) lid.rotation.x = lidFrom + (lidTo - lidFrom) * t * t * (3 - 2 * t);
    const changed = controls.update();
    renderer.render(scene, camera);
    if (changed || t < 1) invalidate();
  }
  const resize = new ResizeObserver(() => {
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    invalidate();
  });
  resize.observe(host);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else invalidate();
  });
  observer.observe(host);
  function visibility() {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else invalidate();
  }
  controls.addEventListener("change", invalidate);
  document.addEventListener("visibilitychange", visibility);
  reduced.addEventListener("change", invalidate);
  const lost = (e: Event) => {
    e.preventDefault();
    onLost();
  };
  renderer.domElement.addEventListener("webglcontextlost", lost);
  return {
    open(value: boolean) {
      if (!lid) return;
      lidFrom = lid.rotation.x;
      lidTo = value ? (-110 * Math.PI) / 180 : 0;
      started = performance.now();
      invalidate();
    },
    reset() {
      controls.reset();
      invalidate();
    },
    rotate(delta: number) {
      const point = camera.position.clone().sub(controls.target);
      point.applyAxisAngle(new T.Vector3(0, 1, 0), delta);
      camera.position.copy(point.add(controls.target));
      invalidate();
    },
    zoom(factor: number) {
      camera.position
        .sub(controls.target)
        .multiplyScalar(factor)
        .clampLength(controls.minDistance, controls.maxDistance)
        .add(controls.target);
      invalidate();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      reduced.removeEventListener("change", invalidate);
      controls.dispose();
      renderer.domElement.removeEventListener("webglcontextlost", lost);
      disposeObject(gltf.scene);
      floor.geometry.dispose();
      (floor.material as T.Material).dispose();
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
function disposeObject(root: T.Object3D) {
  const textures = new Set<T.Texture>(),
    materials = new Set<T.Material>(),
    geometries = new Set<T.BufferGeometry>();
  root.traverse((o) => {
    if (o instanceof T.Mesh) {
      geometries.add(o.geometry);
      for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
        materials.add(mat);
        for (const v of Object.values(mat)) if (v instanceof T.Texture) textures.add(v);
      }
    }
  });
  textures.forEach((t) => {
    const image = t.source?.data;
    if (typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap) image.close();
    t.dispose();
  });
  materials.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
}
