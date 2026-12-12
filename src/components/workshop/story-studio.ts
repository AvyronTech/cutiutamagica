import * as T from "three";

/** Decorative geometry stays beyond the inspection camera; no product dimensions live here. */
export function createStoryStudio(
  size: number,
  detailed: boolean,
  resources: { geos: Set<T.BufferGeometry>; mats: Set<T.Material>; textures: Set<T.Texture> },
  invalidate: () => void,
) {
  const room = new T.Group();
  room.name = "storybook-workshop";
  const table = new T.Group();
  table.name = "transparent-inspection-table";
  let disposed = false;
  const material = (color: number, roughness = 0.8, metalness = 0) => {
    const m = new T.MeshStandardMaterial({ color, roughness, metalness });
    resources.mats.add(m);
    return m;
  };
  const wood = material(0x36231c),
    brass = material(0x9b784b, 0.3, 0.72);
  const backdrop = new T.MeshBasicMaterial({ color: 0xb9a894, side: T.BackSide });
  resources.mats.add(backdrop);
  function mesh(parent: T.Group, geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
    resources.geos.add(geo);
    const object = new T.Mesh(geo, mat);
    object.position.set(x * size, y * size, z * size);
    parent.add(object);
    return object;
  }
  function block(
    parent: T.Group,
    a: number,
    b: number,
    c: number,
    x: number,
    y: number,
    z: number,
    mat = wood,
  ) {
    return mesh(parent, new T.BoxGeometry(a * size, b * size, c * size), mat, x, y, z);
  }
  // The enclosure is outside the complete orbit/zoom range, including the underside.
  mesh(room, new T.CylinderGeometry(size * 6.8, size * 6.8, size * 13, 64, 1, true), backdrop);
  const floorCanvas = document.createElement("canvas");
  floorCanvas.width = floorCanvas.height = 256;
  const floorContext = floorCanvas.getContext("2d")!;
  floorContext.fillStyle = "#271c16";
  floorContext.fillRect(0, 0, 256, 256);
  for (let plank = 0; plank < 8; plank++) {
    floorContext.fillStyle = plank % 2 ? "#302018" : "#35251b";
    floorContext.fillRect(plank * 32 + 1, 0, 30, 256);
    floorContext.strokeStyle = "rgba(12,8,5,.25)";
    for (let line = 0; line < 12; line++) {
      const x = plank * 32 + 2 + line * 2.4;
      floorContext.beginPath();
      floorContext.moveTo(x, 0);
      floorContext.bezierCurveTo(x + 2, 80, x - 2, 175, x, 256);
      floorContext.stroke();
    }
  }
  const floorMap = new T.CanvasTexture(floorCanvas);
  floorMap.colorSpace = T.SRGBColorSpace;
  floorMap.wrapS = floorMap.wrapT = T.RepeatWrapping;
  floorMap.repeat.set(3, 3);
  resources.textures.add(floorMap);
  const floorMaterial = new T.MeshBasicMaterial({ map: floorMap });
  resources.mats.add(floorMaterial);
  const floor = mesh(room, new T.CircleGeometry(size * 6.8, 64), floorMaterial, 0, -6.4, 0);
  floor.rotation.x = -Math.PI / 2;
  new T.TextureLoader().load(
    `/scenes/workshop-story-v1-${detailed ? 1672 : 960}.webp`,
    (map) => {
      if (disposed) {
        map.dispose();
        return;
      }
      map.colorSpace = T.SRGBColorSpace;
      map.wrapS = T.RepeatWrapping;
      map.repeat.set(3, 1);
      map.anisotropy = detailed ? 4 : 1;
      resources.textures.add(map);
      backdrop.map = map;
      backdrop.needsUpdate = true;
      invalidate();
    },
    undefined,
    () => {
      /* The physical room remains available without the decorative image. */
    },
  );
  // Physical shelves and books create parallax when the customer rotates the camera.
  const bookColors = [0x29414a, 0x684635, 0x775c3a, 0x34392e, 0x4c3230];
  const books = bookColors.map((c) => material(c));
  for (const side of [-1, 1]) {
    const shelf = new T.Group();
    shelf.position.set(side * size * 5.8, 0, -size * 0.6);
    shelf.rotation.y = (side * Math.PI) / 2;
    room.add(shelf);
    for (const x of [-1.25, 1.25]) block(shelf, 0.12, 4.8, 0.65, x, 0.8, 0);
    for (let row = 0; row < 3; row++) {
      const y = row * 1.1 - 0.9;
      block(shelf, 2.7, 0.12, 0.85, 0, y, 0);
      for (let i = 0; i < (detailed ? 7 : 4); i++) {
        const x = -1.08 + i * (detailed ? 0.34 : 0.58);
        block(
          shelf,
          0.22,
          0.5 + (i % 3) * 0.12,
          0.46,
          x,
          y + 0.33 + (i % 3) * 0.06,
          0,
          books[(i + row) % books.length],
        );
        block(shelf, 0.17, 0.018, 0.015, x, y + 0.27, 0.24, brass);
      }
    }
    // Lantern geometry glows, with no expensive extra shadow map or animated particles.
    const glow = new T.MeshBasicMaterial({ color: 0xffc97e });
    resources.mats.add(glow);
    const lantern = mesh(
      room,
      new T.CylinderGeometry(size * 0.15, size * 0.21, size * 0.5, 12),
      glow,
      side * 4.6,
      2.1,
      -4.6,
    );
    for (const offset of [-0.29, 0.29])
      mesh(
        room,
        new T.CylinderGeometry(size * 0.27, size * 0.27, size * 0.05, 16),
        brass,
        side * 4.6,
        2.1 + offset,
        -4.6,
      );
    lantern.name = "atelier-lantern";
  }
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
    inspect(cameraY: number) {
      table.visible = cameraY >= -size * 0.03;
    },
    dispose() {
      disposed = true;
    },
  };
}
