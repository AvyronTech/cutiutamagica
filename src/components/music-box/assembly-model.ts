import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { catalogMovement, crankRod, shaft } from "./catalog-movement";
import type { AssemblyProfile } from "./assembly-profiles";

export function buildAssemblyModel(profile: AssemblyProfile, anisotropy: number) {
  const [width, depth, height] = profile.dimensions;
  const wall = 0.24;
  const bottom = 0.25;
  const rim = height - profile.lid;
  const axleY = rim + profile.lid * 0.5;
  const axleZ = -depth / 2 + profile.inset;
  const movementScale = width / 64;
  const crankY = bottom + shaft.y * movementScale;
  const crankZ = shaft.z * movementScale;
  const root = new T.Group();
  const bench = new T.Group();
  const parts: {
    group: T.Group;
    from: T.Vector3;
    turn: T.Euler;
    start: number;
    end: number;
  }[] = [];
  const textures = new Set<T.Texture>();
  const materials = new Set<T.MeshStandardMaterial>();
  const panels: { material: T.MeshStandardMaterial; url: string }[] = [];
  function finish(properties: T.MeshStandardMaterialParameters) {
    const material = new T.MeshStandardMaterial(properties);
    materials.add(material);
    return material;
  }
  function grain() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const context = canvas.getContext("2d");
    if (!context) throw Error("Wood texture unavailable");
    context.fillStyle = "#b8936b";
    context.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 250; i++) {
      context.strokeStyle = i % 4 === 0 ? "#fff0c628" : "#3e231833";
      context.lineWidth = 0.5 + (i % 5) * 0.27;
      context.beginPath();
      for (let x = 0; x <= 512; x += 8) {
        const y = i * 2.08 + Math.sin(x / 104 + i / 23) * 4 + Math.sin(x / 38 + i) * 0.5;
        if (x === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = anisotropy;
    textures.add(map);
    return map;
  }
  const grainMap = grain();
  const wood = finish({ map: grainMap, color: profile.finish, roughness: 0.62 });
  const edge = finish({ map: grainMap, color: profile.ply, roughness: 0.72 });
  const joint = finish({ color: 0x2b1d16, roughness: 0.82 });
  const steel = finish({ color: 0xcdc6b7, metalness: 0.83, roughness: 0.3 });
  const pin = finish({ color: 0x615347, metalness: 0.72, roughness: 0.41 });
  const walnut = finish({ map: grainMap, color: 0x5a3723, roughness: 0.65 });
  const tableLeg = finish({ map: grainMap, color: 0x362217, roughness: 0.79 });
  const mat = finish({ color: 0x30322a, roughness: 0.95 });

  function piece(start: number, end: number, from: T.Vector3, turn = new T.Euler()) {
    const group = new T.Group();
    root.add(group);
    parts.push({ group, from, turn, start, end });
    return group;
  }
  function solid(
    group: T.Group,
    geometry: T.BufferGeometry,
    material: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }
  function block(
    group: T.Group,
    size: [number, number, number],
    position: [number, number, number],
    material: T.Material,
    radius = 0.035,
  ) {
    return solid(
      group,
      radius > 0
        ? new RoundedBoxGeometry(...size, 1, Math.min(radius, ...size.map((v) => v * 0.24)))
        : new T.BoxGeometry(...size),
      material,
      ...position,
    );
  }
  function rod(
    group: T.Group,
    radius: number,
    length: number,
    position: [number, number, number],
    material: T.Material,
  ) {
    return solid(
      group,
      new T.CylinderGeometry(radius, radius, length, 18).rotateZ(Math.PI / 2),
      material,
      ...position,
    );
  }
  function artwork(
    group: T.Group,
    url: string,
    size: [number, number],
    position: [number, number, number],
    rotation: [number, number, number],
  ) {
    const material = finish({ color: profile.finish, roughness: 0.68 });
    const panel = solid(group, new T.PlaneGeometry(...size), material, ...position);
    panel.rotation.set(...rotation);
    panels.push({ material, url });
  }
  // Body panels assemble onto the floor. Their exterior finger joints remain individually visible.
  block(root, [width, bottom, depth], [0, bottom / 2, 0], wood);
  const front = piece(0.01, 0.19, new T.Vector3(0, 0.5, 1.5), new T.Euler(0.11, 0, 0));
  const back = piece(0.015, 0.18, new T.Vector3(0, 0.6, -1.5), new T.Euler(-0.1, 0, 0));
  const sides: T.Group[] = [];
  for (const [direction, group] of [
    [1, front],
    [-1, back],
  ] as const) {
    const z = direction * (depth / 2 - wall / 2);
    const top = direction === 1 && profile.tab ? rim - 0.13 : rim;
    block(group, [width, top - bottom, wall], [0, (top + bottom) / 2, z], wood);
    block(group, [width - 0.04, 0.045, wall + 0.008], [0, top - 0.02, z], edge, 0);
    if (direction === 1 && profile.tab) {
      const railWidth = (width - 1.02) / 2;
      for (const side of [-1, 1]) {
        block(
          group,
          [railWidth, rim - top, wall],
          [side * (0.51 + railWidth / 2), (rim + top) / 2, z],
          wood,
        );
      }
    }
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const y = bottom + (i + 0.55) * ((rim - bottom) / 4);
        block(
          group,
          [0.26, 0.17, 0.012],
          [side * (width / 2 - 0.145), y, direction * (depth / 2 + 0.01)],
          i % 2 ? edge : joint,
          0,
        );
      }
  }
  artwork(
    front,
    profile.front,
    [width - 0.67, rim - bottom - 0.24],
    [0, (rim + bottom) / 2, depth / 2 + 0.017],
    [0, 0, 0],
  );
  for (const side of [-1, 1]) {
    const group = piece(
      0.04,
      0.23,
      new T.Vector3(side * 1.7, 0.55, 0),
      new T.Euler(0, 0, side * -0.13),
    );
    sides.push(group);
    const shape = new T.Shape();
    const nose = -depth / 2 + wall;
    const tail = depth / 2;
    shape.moveTo(nose, bottom);
    shape.lineTo(tail, bottom);
    shape.lineTo(tail, axleY);
    shape.quadraticCurveTo(tail, axleY + 0.24, tail - 0.23, axleY + 0.24);
    shape.quadraticCurveTo(tail - 0.48, axleY + 0.23, tail - 0.55, rim + 0.12);
    shape.lineTo(nose, rim);
    shape.closePath();
    if (side === 1) {
      const hole = new T.Path();
      hole.absarc(-crankZ, crankY, 0.17, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
    const g = new T.ExtrudeGeometry(shape, { depth: wall, bevelEnabled: false, curveSegments: 10 });
    solid(group, g.rotateY(Math.PI / 2), wood, side === 1 ? width / 2 - wall : -width / 2, 0, 0);
    const x = side * (width / 2 + 0.013);
    rod(group, 0.092, 0.035, [x, axleY, axleZ], pin);
    rod(group, 0.037, 0.044, [x, axleY, axleZ], steel);
    if (side === 1) {
      const bearing = new T.Mesh(
        new T.TorusGeometry(0.155, 0.031, 6, 20).rotateY(Math.PI / 2),
        pin,
      );
      bearing.position.set(x, crankY, crankZ);
      group.add(bearing);
      if (profile.right)
        artwork(
          group,
          profile.right,
          [depth - 1.64, rim - bottom - 0.43],
          [x, (rim + bottom) / 2 - 0.07, 0.65],
          [0, Math.PI / 2, 0],
        );
    }
    for (let i = 0; i < 3; i++)
      block(group, [0.016, 0.024, depth - 0.53], [x, rim - 0.02 - i * 0.071, 0.03], edge, 0);
  }
  const mechanism = piece(0.2, 0.4, new T.Vector3(0, 4.1, 1.1), new T.Euler(0.17, -0.15, 0.08));
  const movement = catalogMovement();
  movement.position.y = bottom;
  movement.scale.setScalar(movementScale);
  mechanism.add(movement);

  const lidMount = piece(0.39, 0.54, new T.Vector3(0, 2.85, -1.38), new T.Euler(-0.16, 0.1, 0));
  const lid = new T.Group();
  lid.position.set(0, axleY, axleZ);
  lidMount.add(lid);
  const lidWidth = width - 2 * wall - 0.07;
  const lidDepth = depth - profile.inset - 0.08;
  const lidCenter = lidDepth / 2;
  block(lid, [lidWidth, profile.lid, lidDepth], [0, 0, lidCenter], wood, 0.04);
  // A continuous, narrow gap stays clear of the ears on both sides when the lid closes.
  for (const y of [-profile.lid / 3, 0, profile.lid / 3])
    block(lid, [lidWidth - 0.04, 0.024, 0.016], [0, y, lidDepth], edge, 0);
  for (const side of [-1, 1])
    rod(lid, 0.057, wall + 0.065, [side * (lidWidth / 2 + wall / 2), 0, 0], pin);
  if (profile.tab)
    block(lid, [0.83, profile.lid * 0.68, 0.23], [0, -0.013, lidDepth - 0.035], wood, 0.04);
  artwork(
    lid,
    profile.inner,
    [lidWidth - 0.15, lidDepth - 0.16],
    [0, -profile.lid / 2 - 0.006, lidCenter],
    [Math.PI / 2, 0, 0],
  );
  if (profile.top)
    artwork(
      lid,
      profile.top,
      [lidWidth - 0.17, lidDepth - 0.19],
      [0, profile.lid / 2 + 0.007, lidCenter],
      [-Math.PI / 2, 0, 0],
    );

  const crankMount = piece(0.58, 0.73, new T.Vector3(3.9, 0.7, 0.15), new T.Euler(0, 0.25, -0.25));
  const crank = new T.Group();
  crank.position.set(width / 2, crankY, crankZ);
  crankMount.add(crank);
  solid(crank, crankRod().scale(movementScale, movementScale, movementScale), steel, 0, 0, 0);
  const grip = rod(crank, 0.17, 0.64, [1.46, -0.8, 0], steel);
  rod(crank, 0.153, 0.042, [1.79, -0.8, 0], pin);

  // The workshop furniture remains stationary as the camera moves around the model.
  block(bench, [12.5, 0.47, 9.5], [0, -0.32, 0.2], walnut, 0.16);
  block(bench, [10.1, 0.34, 7.7], [0, -0.73, 0.2], tableLeg, 0.09);
  for (const x of [-4.6, 4.6])
    for (const z of [-3.1, 3.45]) block(bench, [0.59, 4.1, 0.57], [x, -2.91, z], tableLeg, 0.055);
  block(bench, [8.4, 0.065, 6.75], [0.2, -0.04, 0.03], mat, 0.14);
  for (const z of [-3.9, 3.9])
    block(bench, [12.3, 0.012, 0.016], [0, -0.079, z + 0.2], tableLeg, 0);
  const driver = new T.Group();
  driver.position.set(-4.83, 0.045, 1.39);
  driver.rotation.y = Math.PI * 0.33;
  rod(driver, 0.162, 1.19, [0, 0.1, 0], edge);
  rod(driver, 0.058, 0.9, [0.96, 0.1, 0], steel);
  const tip = block(driver, [0.22, 0.034, 0.09], [1.5, 0.1, 0], steel, 0);
  tip.rotation.x = 0.17;
  bench.add(driver);
  const shadows = document.createElement("canvas");
  shadows.width = shadows.height = 128;
  const context = shadows.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(64, 64, 8, 64, 64, 63);
    gradient.addColorStop(0, "#000b");
    gradient.addColorStop(0.55, "#0006");
    gradient.addColorStop(1, "#0000");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    const map = new T.CanvasTexture(shadows);
    textures.add(map);
    const shadow = new T.Mesh(
      new T.PlaneGeometry(width * 1.52, depth * 1.55),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.003;
    bench.add(shadow);
  }

  // Batch only static meshes. Movable pieces, artwork and the pointer target keep their transforms.
  function batch(group: T.Group) {
    const buckets = new Map<T.Material, T.BufferGeometry[]>();
    for (const child of [...group.children]) {
      if (!(child instanceof T.Mesh) || panels.some((p) => p.material === child.material)) continue;
      if (!(child.material instanceof T.MeshStandardMaterial)) continue;
      child.updateMatrix();
      const geometry = child.geometry.index
        ? child.geometry.toNonIndexed()
        : child.geometry.clone();
      geometry.applyMatrix4(child.matrix);
      const bucket = buckets.get(child.material) ?? [];
      bucket.push(geometry);
      buckets.set(child.material, bucket);
      child.geometry.dispose();
      child.removeFromParent();
    }
    for (const [material, geometries] of buckets) {
      const merged = mergeGeometries(geometries);
      if (merged) group.add(new T.Mesh(merged, material));
      geometries.forEach((g) => g.dispose());
    }
  }
  [front, back, ...sides, lid, bench, driver].forEach(batch);
  return { root, bench, parts, lid, crank, grip, panels, materials, textures };
}
