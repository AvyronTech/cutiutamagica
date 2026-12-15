import * as T from "three";

/** The glass display and its contact shadow share the product's 3D space. */
export function createStoryStudio(
  size: number,
  detailed: boolean,
  resources: { geos: Set<T.BufferGeometry>; mats: Set<T.Material>; textures: Set<T.Texture> },
) {
  const table = new T.Group();
  table.name = "transparent-inspection-table";
  const segments = detailed ? 80 : 40;

  function mesh(geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
    resources.geos.add(geo);
    resources.mats.add(mat);
    const object = new T.Mesh(geo, mat);
    object.position.set(x * size, y * size, z * size);
    table.add(object);
    return object;
  }

  const glass = new T.MeshStandardMaterial({
    color: 0xb9ddd5,
    transparent: true,
    opacity: 0.15,
    roughness: 0.18,
    metalness: 0.16,
    depthWrite: false,
    envMapIntensity: 0.65,
  });
  const top = mesh(
    new T.CylinderGeometry(size * 1.02, size * 1.02, size * 0.014, segments),
    glass,
    0,
    -0.011,
    0,
  );
  top.name = "clear-glass-tabletop";
  const rim = new T.MeshStandardMaterial({
    color: 0x749e95,
    roughness: 0.18,
    metalness: 0.42,
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
  });
  const ring = mesh(
    new T.TorusGeometry(size * 1.02, size * 0.0032, 6, segments),
    rim,
    0,
    -0.008,
    0,
  );
  ring.rotation.x = Math.PI / 2;

  const brass = new T.MeshStandardMaterial({ color: 0x6d5237, roughness: 0.38, metalness: 0.66 });
  const leg = new T.CylinderGeometry(size * 0.015, size * 0.023, size * 2.7, 12);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + Math.PI / 2;
    mesh(leg, brass, Math.sin(angle) * 0.91, -1.37, Math.cos(angle) * 0.91);
  }

  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const ctx = shadowCanvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
  gradient.addColorStop(0, "rgba(10,15,14,.62)");
  gradient.addColorStop(0.52, "rgba(10,15,14,.34)");
  gradient.addColorStop(1, "rgba(10,15,14,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const shadowMap = new T.CanvasTexture(shadowCanvas);
  resources.textures.add(shadowMap);
  const shadow = mesh(
    new T.PlaneGeometry(size * 1.58, size * 1.25),
    new T.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
    0,
    -0.003,
    0,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = 1;
  return table;
}
