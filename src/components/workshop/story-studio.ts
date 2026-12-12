import * as T from "three";

/** Native 4K offline-rendered room; only the transparent inspection furniture is live geometry. */
export function createStoryStudio(
  size: number,
  detailed: boolean,
  resources: { geos: Set<T.BufferGeometry>; mats: Set<T.Material>; textures: Set<T.Texture> },
  invalidate: () => void,
  textureLimit = 4096,
) {
  const room = new T.Group();
  room.name = "native-4k-workshop";
  const table = new T.Group();
  table.name = "transparent-inspection-table";
  let disposed = false,
    requested = 0;
  const material = (color: number, roughness = 0.8, metalness = 0) => {
    const value = new T.MeshStandardMaterial({ color, roughness, metalness });
    resources.mats.add(value);
    return value;
  };
  const brass = material(0x9b784b, 0.3, 0.72);
  function mesh(parent: T.Group, geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
    resources.geos.add(geo);
    const object = new T.Mesh(geo, mat);
    object.position.set(x * size, y * size, z * size);
    parent.add(object);
    return object;
  }
  const backdrop = new T.MeshBasicMaterial({
    color: 0xffffff,
    side: T.BackSide,
    toneMapped: false,
  });
  resources.mats.add(backdrop);
  const shell = mesh(room, new T.SphereGeometry(size * 6.8, 64, 32), backdrop);
  shell.rotation.y = Math.atan2(1.42, -1);
  function load(width: number) {
    if (disposed || width <= requested) return;
    requested = width;
    new T.TextureLoader().load(
      `/scenes/workshop-native-v2-panorama-${width}.webp`,
      (map) => {
        if (disposed || width < requested) {
          map.dispose();
          return;
        }
        map.colorSpace = T.SRGBColorSpace;
        map.wrapS = T.RepeatWrapping;
        map.anisotropy = detailed ? 4 : 1;
        if (backdrop.map) {
          resources.textures.delete(backdrop.map);
          backdrop.map.dispose();
        }
        resources.textures.add(map);
        backdrop.map = map;
        backdrop.needsUpdate = true;
        invalidate();
      },
      undefined,
      () => {
        /* The stage colour and interactive product stay usable. */
      },
    );
  }
  load(1024);
  const glass = detailed
    ? new T.MeshPhysicalMaterial({
        color: 0xffffff,
        transmission: 1,
        transparent: true,
        opacity: 0.35,
        thickness: size * 0.006,
        roughness: 0.015,
        envMapIntensity: 0.35,
        metalness: 0,
        ior: 1.46,
        clearcoat: 0.35,
        clearcoatRoughness: 0.03,
        attenuationColor: new T.Color(0xc9eee5),
        attenuationDistance: size * 100,
      })
    : new T.MeshStandardMaterial({
        color: 0xd4f1ed,
        transparent: true,
        opacity: 0.1,
        roughness: 0.16,
        metalness: 0.15,
        depthWrite: false,
      });
  resources.mats.add(glass);
  const top = mesh(
    table,
    new T.CylinderGeometry(size * 1.05, size * 1.05, size * 0.014, detailed ? 96 : 48),
    glass,
    0,
    -0.011,
    0,
  );
  top.name = "clear-glass-tabletop";
  const edge = material(0xa6c8c0, 0.18, 0.48);
  const ring = mesh(
    table,
    new T.TorusGeometry(size * 1.05, size * 0.004, 6, 96),
    edge,
    0,
    -0.011,
    0,
  );
  ring.rotation.x = Math.PI / 2;
  // Legs are outside the product silhouette; no opaque pedestal under the QR label.
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + Math.PI / 2;
    mesh(
      table,
      new T.CylinderGeometry(size * 0.018, size * 0.025, size * 6.38, 12),
      brass,
      Math.sin(angle) * 0.94,
      -3.21,
      Math.cos(angle) * 0.94,
    );
  }
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const ctx = shadowCanvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
  gradient.addColorStop(0, "rgba(12,18,18,.24)");
  gradient.addColorStop(1, "rgba(12,18,18,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const shadowMap = new T.CanvasTexture(shadowCanvas);
  resources.textures.add(shadowMap);
  const shadowMat = new T.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  resources.mats.add(shadowMat);
  const shadow = mesh(
    table,
    new T.PlaneGeometry(size * 1.55, size * 1.2),
    shadowMat,
    0,
    -0.0035,
    0,
  );
  shadow.rotation.x = -Math.PI / 2;
  return {
    room,
    table,
    inspect(cameraY: number, pixelWidth: number) {
      table.visible = cameraY >= -size * 0.03;
      if (detailed && backdrop.map) {
        const desired =
          pixelWidth >= 2000 && textureLimit >= 4096 ? 4096 : textureLimit >= 2048 ? 2048 : 1024;
        load(desired);
      }
    },
    dispose() {
      disposed = true;
    },
  };
}
