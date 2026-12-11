import * as T from "three";
import { catalogMovement, crankRod, shaft } from "./catalog-movement";

export type ProductMeshReference = {
  name: string;
  width: number;
  depth: number;
  height: number;
  tone: string;
  sourceNote: string;
  textures: Partial<
    Record<"front" | "right" | "left" | "back" | "inside" | "outside" | "bottom", string>
  >;
  revision: string;
  unverifiedSurfaces: string[];
};
/** Authoring only. The storefront loads the reviewed, self-contained GLB. */
export async function createCatalogProductMesh(reference: ProductMeshReference) {
  const root = new T.Group();
  root.name = "music_box";
  root.userData = {
    revision: reference.revision,
    reference: reference.sourceNote,
    unverifiedSurfaces: reference.unverifiedSurfaces,
    physicalMeasurementsValidated: false,
  };
  const { width: w, depth: d, height: h } = reference,
    wall = 2.6,
    lidThickness = 2.4,
    bodyHeight = h - lidThickness;
  const loader = new T.TextureLoader();
  const textures = new Map<string, T.Texture>();
  await Promise.all(
    Object.entries(reference.textures).map(async ([side, url]) => {
      const texture = await loader.loadAsync(url!);
      texture.colorSpace = T.SRGBColorSpace;
      textures.set(side, texture);
    }),
  );
  const wood = new T.MeshStandardMaterial({ color: reference.tone, roughness: 0.72 });
  const inner = new T.MeshStandardMaterial({
    color: new T.Color(reference.tone).multiplyScalar(1.12),
    roughness: 0.83,
  });
  const edge = new T.MeshStandardMaterial({
    color: reference.tone === "#c99758" ? "#6c4321" : "#9a693d",
    roughness: 0.76,
  });
  const metal = new T.MeshStandardMaterial({ color: "#ddd9cb", metalness: 0.88, roughness: 0.25 });
  const black = new T.MeshStandardMaterial({ color: "#242320", metalness: 0.45, roughness: 0.48 });
  function box(
    parent: T.Group,
    name: string,
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    mat: T.Material,
  ) {
    const mesh = new T.Mesh(new T.BoxGeometry(a, b, c), mat);
    mesh.position.set(x, y, z);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  box(root, "bottom", 0, wall / 2, 0, w, wall, d, wood);
  for (const sign of [-1, 1]) {
    box(
      root,
      sign === 1 ? "front_wall" : "rear_wall",
      0,
      bodyHeight / 2,
      (sign * (d - wall)) / 2,
      w,
      bodyHeight,
      wall,
      wood,
    );
    box(
      root,
      sign === 1 ? "right_wall" : "left_wall",
      (sign * (w - wall)) / 2,
      bodyHeight / 2,
      0,
      wall,
      bodyHeight,
      d - 2 * wall,
      wood,
    );
  }
  box(root, "floor_inner", 0, wall + 0.02, 0, w - 2 * wall, 0.1, d - 2 * wall, inner);
  function panel(
    parent: T.Group,
    side: string,
    width: number,
    height: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
  ) {
    const map = textures.get(side);
    if (!map) return;
    const m = new T.MeshBasicMaterial({ map, toneMapped: false });
    const mesh = new T.Mesh(new T.PlaneGeometry(width, height), m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    mesh.name = side + "_artwork";
    parent.add(mesh);
  }
  panel(root, "front", w, bodyHeight, 0, bodyHeight / 2, d / 2 + 0.03, 0, 0);
  panel(root, "right", d, bodyHeight, w / 2 + 0.03, bodyHeight / 2, 0, 0, Math.PI / 2);
  panel(root, "left", d, bodyHeight, -w / 2 - 0.03, bodyHeight / 2, 0, 0, -Math.PI / 2);
  panel(root, "back", w, bodyHeight, 0, bodyHeight / 2, -d / 2 - 0.03, 0, Math.PI);
  // Finger joints remain real geometry; unobserved decoration is never invented.
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      for (let n = 0; n < 5; n++)
        box(
          root,
          "finger_joint",
          x * (w / 2 - 0.6),
          ((n + 0.5) * bodyHeight) / 5,
          z * (d / 2 - 0.6),
          1.2,
          bodyHeight / 5 - 0.2,
          1.2,
          n % 2 ? edge : wood,
        );
  const lid = new T.Group();
  lid.name = "lid_hinge";
  lid.position.set(0, bodyHeight, -d / 2);
  root.add(lid);
  box(lid, "lid_body", 0, lidThickness / 2, d / 2, w, lidThickness, d, wood);
  panel(lid, "inside", w - 0.4, d - 0.4, 0, -0.045, d / 2, Math.PI / 2, 0);
  panel(lid, "outside", w - 0.4, d - 0.4, 0, lidThickness + 0.045, d / 2, -Math.PI / 2, 0);
  for (const sign of [-1, 1]) {
    box(
      root,
      "hinge_cheek",
      (sign * (w - wall)) / 2,
      bodyHeight + 1.1,
      -d / 2 + 2,
      wall,
      5,
      7,
      wood,
    );
    const pin = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, wall + 1, 24), black);
    pin.rotation.z = Math.PI / 2;
    pin.position.set((sign * (w - wall)) / 2, bodyHeight, -d / 2 + 2);
    root.add(pin);
  }
  const movement = catalogMovement();
  movement.name = "musical_movement";
  const movementScale = Math.min(
    (w - 2 * wall) / 55,
    (d - 2 * wall) / 43,
    (bodyHeight - wall) / 25,
  );
  movement.scale.setScalar(movementScale);
  movement.position.y = wall + bodyHeight * 0.17;
  root.add(movement);
  const handle = new T.Group();
  handle.name = "crank";
  handle.position.set(
    w / 2,
    movement.position.y + shaft.y * movementScale,
    shaft.z * movementScale,
  );
  handle.scale.setScalar(movementScale);
  root.add(handle);
  const rod = new T.Mesh(crankRod(), metal);
  handle.add(rod);
  const grip = new T.Mesh(new T.CylinderGeometry(1.8, 1.8, 7.5, 24), metal);
  grip.rotation.z = Math.PI / 2;
  grip.position.set(15, -8, 0);
  handle.add(grip);
  lid.rotation.x = (-110 * Math.PI) / 180;
  root.userData.lidOpening = 110;
  root.updateMatrixWorld(true);
  return root;
}
