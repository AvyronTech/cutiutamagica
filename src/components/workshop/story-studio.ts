import * as T from "three";

/** The glass display and its contact shadow render from a fixed studio camera. */
export function createStoryStudio(
  size: number,
  detailed: boolean,
  resources: { geos: Set<T.BufferGeometry>; mats: Set<T.Material>; textures: Set<T.Texture> },
) {
  const table = new T.Group();
  table.name = "transparent-inspection-table";
  const segments = detailed ? 80 : 48;
  const radius = 0.93;

  function mesh(geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
    resources.geos.add(geo);
    resources.mats.add(mat);
    const object = new T.Mesh(geo, mat);
    object.position.set(x * size, y * size, z * size);
    table.add(object);
    return object;
  }

  const glass = new T.MeshStandardMaterial({
    color: 0xe7eee8,
    transparent: true,
    opacity: 0.075,
    roughness: 0.15,
    metalness: 0.16,
    depthWrite: false,
    envMapIntensity: 0.95,
  });
  const top = mesh(
    new T.CylinderGeometry(size * radius, size * radius, size * 0.017, segments),
    glass,
    0,
    -0.012,
    0,
  );
  top.name = "clear-glass-tabletop";
  const rim = new T.MeshStandardMaterial({
    color: 0x9a9284,
    roughness: 0.18,
    metalness: 0.42,
    transparent: true,
    opacity: 0.47,
    depthWrite: false,
  });
  const ring = mesh(
    new T.TorusGeometry(size * radius, size * 0.0035, 6, segments),
    rim,
    0,
    -0.008,
    0,
  );
  ring.rotation.x = Math.PI / 2;
  const bevel = mesh(
    new T.TorusGeometry(size * (radius - 0.005), size * 0.0016, 6, segments),
    new T.MeshStandardMaterial({
      color: 0xf2e5cf,
      metalness: 0.38,
      roughness: 0.12,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      envMapIntensity: 1.05,
    }),
    0,
    -0.003,
  );
  bevel.rotation.x = Math.PI / 2;

  const brass = new T.MeshStandardMaterial({ color: 0x6a4830, roughness: 0.44, metalness: 0.7 });
  const leg = new T.CylinderGeometry(size * 0.024, size * 0.031, size * 1.44, 12);
  const fitting = new T.CylinderGeometry(size * 0.045, size * 0.028, size * 0.034, 12);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + Math.PI / 2;
    const x = Math.sin(angle) * 0.77;
    const z = Math.cos(angle) * 0.77;
    mesh(leg, brass, x, -0.757, z);
    mesh(fitting, brass, x, -0.039, z);
  }

  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const ctx = shadowCanvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(60, 59, 13, 66, 64, 62);
  gradient.addColorStop(0, "rgba(32,18,12,.78)");
  gradient.addColorStop(0.51, "rgba(32,18,12,.53)");
  gradient.addColorStop(1, "rgba(32,18,12,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const shadowMap = new T.CanvasTexture(shadowCanvas);
  resources.textures.add(shadowMap);
  const shadow = mesh(
    new T.PlaneGeometry(size * 1.48, size * 1.24),
    new T.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
    0.075,
    -0.002,
    -0.025,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = 1;
  // A soft floor shadow grounds the legs while leaving the photographed grain visible.
  const floor = shadow.material.clone();
  floor.opacity = 0.29;
  const floorShadow = mesh(new T.PlaneGeometry(size * 1.8, size * 1.72), floor, 0.1, -1.48, -0.02);
  floorShadow.rotation.x = -Math.PI / 2;
  return table;
}
