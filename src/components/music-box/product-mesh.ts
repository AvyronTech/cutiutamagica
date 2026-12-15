import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { catalogMovement, crankRod, shaft } from "./catalog-movement";

export type ProductMeshReference = {
  name: string;
  width: number;
  depth: number;
  height: number;
  tone: string;
  sourceNote: string;
  theme: "moonlit" | "sunlight" | "autumn" | "library" | "winter";
  opening: number;
  wall: number;
  lid: number;
  tab?: boolean;
  textures: Partial<
    Record<"front" | "right" | "left" | "back" | "inside" | "outside" | "bottom", string>
  >;
  revision: string;
  unverifiedSurfaces: string[];
  reconstructedSurfaces?: string[];
};

function woodGrain() {
  const image = document.createElement("canvas");
  image.width = 256;
  image.height = 128;
  const context = image.getContext("2d")!;
  context.fillStyle = "#ece6df";
  context.fillRect(0, 0, image.width, image.height);
  for (let row = 0; row < image.height; row += 0.65) {
    context.strokeStyle = `rgba(71,55,43,${0.04 + 0.13 * Math.abs(Math.sin(row * 2.71))})`;
    context.lineWidth = 0.5 + 0.4 * Math.abs(Math.cos(row * 4.2));
    context.beginPath();
    for (let x = 0; x <= image.width; x += 8) {
      const y = row + 1.4 * Math.sin(x / 47 + row / 18) + 0.6 * Math.sin(x / 20 + row / 7);
      if (x === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();
  }
  const grain = new T.CanvasTexture(image);
  grain.colorSpace = T.SRGBColorSpace;
  grain.userData.mimeType = "image/jpeg";
  return grain;
}

/** Authoring only. The storefront loads the reviewed, self-contained GLB. */
export async function createCatalogProductMesh(reference: ProductMeshReference) {
  const root = new T.Group();
  root.name = "music_box";
  root.userData = {
    revision: reference.revision,
    reference: reference.sourceNote,
    unverifiedSurfaces: reference.unverifiedSurfaces,
    reconstructedSurfaces: reference.reconstructedSurfaces ?? [],
    physicalMeasurementsValidated: false,
    stage: reference.theme,
    lidOpening: reference.opening,
  };
  const { width: w, depth: d, height: h } = reference,
    wall = reference.wall,
    lidThickness = reference.lid,
    bodyHeight = h - lidThickness;
  const loader = new T.TextureLoader();
  const textures = new Map<string, T.Texture>();
  await Promise.all(
    Object.entries(reference.textures).map(async ([side, url]) => {
      const texture = await loader.loadAsync(url!);
      texture.colorSpace = T.SRGBColorSpace;
      texture.userData.mimeType = "image/jpeg";
      textures.set(side, texture);
    }),
  );
  const map = woodGrain();
  const wood = new T.MeshStandardMaterial({ color: reference.tone, map, roughness: 0.73 });
  const inner = new T.MeshStandardMaterial({
    color: new T.Color(reference.tone).multiplyScalar(1.12),
    map,
    roughness: 0.83,
  });
  const edge = new T.MeshStandardMaterial({
    color: reference.tone === "#c99758" ? "#654327" : "#674631",
    roughness: 0.76,
    map,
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
    radius = 0,
  ) {
    const mesh = new T.Mesh(
      radius ? new RoundedBoxGeometry(a, b, c, 2, radius) : new T.BoxGeometry(a, b, c),
      mat,
    );
    mesh.position.set(x, y, z);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  box(root, "bottom", 0, wall / 2, 0, w - 0.35, wall, d - 0.35, wood, 0.25);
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
      0.23,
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
      0.2,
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
    const m = new T.MeshStandardMaterial({ map, roughness: 0.82 });
    const mesh = new T.Mesh(new T.PlaneGeometry(width, height), m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    mesh.name = side + "_artwork";
    parent.add(mesh);
  }
  panel(root, "front", w - 0.5, bodyHeight - 0.5, 0, bodyHeight / 2, d / 2 + 0.025, 0, 0);
  panel(root, "right", d - 0.5, bodyHeight - 0.5, w / 2 + 0.025, bodyHeight / 2, 0, 0, Math.PI / 2);
  panel(
    root,
    "left",
    d - 0.5,
    bodyHeight - 0.5,
    -w / 2 - 0.025,
    bodyHeight / 2,
    0,
    0,
    -Math.PI / 2,
  );
  panel(root, "back", w - 0.5, bodyHeight - 0.5, 0, bodyHeight / 2, -d / 2 - 0.025, 0, Math.PI);
  // The tabs extend through alternating walls. No engraving is invented for the back or base.
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      for (let n = 0; n < 5; n++)
        box(
          root,
          "finger_joint",
          x * (w / 2 - (n % 2 ? wall * 0.56 : 0.54)),
          ((n + 0.5) * bodyHeight) / 5,
          z * (d / 2 - (n % 2 ? 0.54 : wall * 0.56)),
          n % 2 ? wall * 1.15 : 1.14,
          bodyHeight / 5 - 0.22,
          n % 2 ? 1.14 : wall * 1.15,
          edge,
          0.15,
        );
  const lid = new T.Group();
  lid.name = "lid_hinge";
  lid.position.set(0, bodyHeight, -d / 2 + 1.3);
  root.add(lid);
  const insetLid = reference.theme === "winter" || reference.theme === "library";
  const lidWidth = w - (insetLid ? wall * 1.65 : 0.6);
  const lidDepth = d - 1.8;
  const lidCenter = d / 2 - 1.3;
  box(
    lid,
    "lid_body",
    0,
    lidThickness / 2,
    lidCenter,
    lidWidth,
    lidThickness,
    lidDepth,
    wood,
    0.28,
  );
  box(
    lid,
    "laminated_edge",
    0,
    lidThickness * 0.42,
    lidCenter,
    lidWidth + 0.025,
    0.24,
    lidDepth + 0.025,
    edge,
  );
  if (reference.tab)
    box(
      lid,
      "lid_pull_tab",
      0,
      lidThickness / 2,
      lidCenter + lidDepth / 2,
      9.5,
      lidThickness,
      3.2,
      wood,
      0.45,
    );
  panel(lid, "inside", lidWidth - 0.7, lidDepth - 0.7, 0, -0.045, lidCenter, Math.PI / 2, 0);
  panel(
    lid,
    "outside",
    lidWidth - 0.7,
    lidDepth - 0.7,
    0,
    lidThickness + 0.045,
    lidCenter,
    -Math.PI / 2,
    0,
  );
  for (const sign of [-1, 1]) {
    box(
      root,
      "hinge_cheek",
      (sign * (w - wall)) / 2,
      bodyHeight - 0.5,
      lid.position.z,
      wall,
      5.2,
      insetLid ? 6.2 : 5,
      wood,
      0.85,
    );
    const pin = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, wall + 1, 24), black);
    pin.rotation.z = Math.PI / 2;
    pin.position.set((sign * (w - wall)) / 2, bodyHeight + 0.5, lid.position.z);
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
  const collar = new T.Mesh(new T.CylinderGeometry(2.15, 2.15, 0.8, 24), black);
  collar.rotation.z = Math.PI / 2;
  handle.add(collar);
  lid.rotation.x = (-reference.opening * Math.PI) / 180;
  root.updateMatrixWorld(true);
  return root;
}
