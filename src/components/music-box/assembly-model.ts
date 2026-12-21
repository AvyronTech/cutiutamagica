import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { catalogMovement, crankRod, shaft } from "./catalog-movement";
import { createAssemblyArtwork } from "./assembly-artwork";
import { assemblySequence, type AssemblyProfile } from "./assembly-profiles";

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
  const parts: {
    group: T.Group;
    from: T.Vector3;
    turn: T.Euler;
    start: number;
    end: number;
    lift: number;
  }[] = [];
  const textures = new Set<T.Texture>();
  const materials = new Set<T.MeshStandardMaterial>();
  const art = createAssemblyArtwork(anisotropy);
  Object.values(art).forEach((texture) => textures.add(texture));
  const panelMaterials = new Set<T.Material>();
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
    const pixels = context.createImageData(512, 512);
    function noise(value: number, salt: number) {
      function sample(row: number) {
        const bits = Math.imul(row ^ salt, 0x45d9f3b);
        return (Math.imul(bits ^ (bits >>> 16), 0x45d9f3b) >>> 0) / 0xffffffff;
      }
      const row = Math.floor(value);
      const f = value - row;
      const smooth = f * f * (3 - 2 * f);
      return T.MathUtils.lerp(sample(row), sample(row + 1), smooth) - 0.5;
    }
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        const fiber = y + Math.sin(x / 113 + y / 71) * 5 + Math.sin(x / 43 + y / 117) * 1.7;
        const tone = noise(fiber / 28 + x / 340, 23) * 14;
        const bands = noise(fiber / 7, 61) * 12 + noise(fiber / 2.4, 97) * 8;
        const pores = noise(fiber + x / 95, 173) * 5;
        const variation = tone + bands + pores;
        const pixel = (y * 512 + x) * 4;
        pixels.data[pixel] = 220 + variation;
        pixels.data[pixel + 1] = 209 + variation;
        pixels.data[pixel + 2] = 193 + variation;
        pixels.data[pixel + 3] = 255;
      }
    }
    context.putImageData(pixels, 0, 0);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = anisotropy;
    textures.add(map);
    return map;
  }
  const grainMap = grain();
  const wood = finish({
    map: grainMap,
    bumpMap: grainMap,
    bumpScale: 0.025,
    color: profile.finish,
    roughness: 0.66,
  });
  const edge = finish({ map: grainMap, color: profile.ply, roughness: 0.76 });
  const steel = finish({ color: 0xcdc6b7, metalness: 0.83, roughness: 0.3 });
  const pin = finish({ color: 0x615347, metalness: 0.72, roughness: 0.41 });

  function piece(
    id: keyof typeof assemblySequence,
    from: T.Vector3,
    turn = new T.Euler(),
    lift = 0,
  ) {
    const group = new T.Group();
    group.name = id;
    root.add(group);
    const { start, end } = assemblySequence[id];
    parts.push({ group, from, turn, start, end, lift });
    return group;
  }
  function solid(
    group: T.Group,
    geometry: T.BufferGeometry,
    material: T.Material | T.Material[],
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
    material: T.Material | T.Material[],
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
    map: T.Texture,
    size: [number, number],
    position: [number, number, number],
    rotation: [number, number, number],
  ) {
    const material = finish({
      map,
      alphaTest: 0.035,
      roughness: 0.7,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const panel = solid(group, new T.PlaneGeometry(...size), material, ...position);
    panel.rotation.set(...rotation);
    panelMaterials.add(material);
  }
  // Alternate full-depth wooden fingers with the shoulders of the adjacent panel.
  const fingerRows = 6;
  const fingerHeight = (rim - bottom) / fingerRows;
  const joinClearance = 0.012;
  const endFinger = (row: number) => row % 2 === 0;
  const base = piece("base", new T.Vector3(0, 0.9, 0.24), new T.Euler(0.13, 0.05, -0.07));
  block(base, [width - 2 * wall, bottom, depth - 2 * wall], [0, bottom / 2, 0], wood, 0.02);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      block(
        base,
        [wall, bottom, wall],
        [(x * (width - wall)) / 2, bottom / 2, (z * (depth - wall)) / 2],
        edge,
        0.008,
      );
    }
  }
  // Alternating base fingers are shared by the floor and the four walls.
  function floorJoint(group: T.Group, direction: number, acrossWidth: boolean) {
    const count = acrossWidth ? 7 : 5;
    const span = (acrossWidth ? width : depth) - 2 * wall;
    const step = span / count;
    const offset = (direction * ((acrossWidth ? depth : width) - wall)) / 2;
    for (let i = 0; i < count; i++) {
      const center = -span / 2 + (i + 0.5) * step;
      const floorFinger = i % 2 === 0;
      block(
        floorFinger ? base : group,
        acrossWidth ? [step - joinClearance, bottom, wall] : [wall, bottom, step - joinClearance],
        acrossWidth ? [center, bottom / 2, offset] : [offset, bottom / 2, center],
        floorFinger ? edge : wood,
        0.008,
      );
    }
  }
  const back = piece("back", new T.Vector3(0, 2.25, -4.5), new T.Euler(-0.45, 0, 0), 0.32);
  const front = piece("front", new T.Vector3(0, 2.1, 4.5), new T.Euler(0.45, 0, 0), 0.3);
  const sides: T.Group[] = [];
  for (const [direction, group] of [
    [1, front],
    [-1, back],
  ] as const) {
    const z = direction * (depth / 2 - wall / 2);
    floorJoint(group, direction, true);
    const top = direction === 1 && profile.tab ? rim - 0.13 : rim;
    const span = width - 2 * wall;
    block(group, [span, top - bottom, wall], [0, (top + bottom) / 2, z], wood, 0.016);
    if (top < rim) {
      const railWidth = (span - 1.02) / 2;
      for (const side of [-1, 1])
        block(
          group,
          [railWidth, rim - top, wall],
          [side * (0.51 + railWidth / 2), (rim + top) / 2, z],
          wood,
          0.01,
        );
    }
    for (const side of [-1, 1]) {
      for (let row = 0; row < fingerRows; row++) {
        if (!endFinger(row)) continue;
        const y = bottom + (row + 0.5) * fingerHeight;
        block(
          group,
          [wall, fingerHeight - joinClearance, wall],
          [side * (width / 2 - wall / 2), y, z],
          [edge, edge, edge, edge, wood, wood],
          0.008,
        );
      }
    }
    artwork(
      group,
      art.front,
      [width - 0.67, rim - bottom - 0.34],
      [0, (rim + bottom) / 2, direction * (depth / 2 + 0.006)],
      [0, direction < 0 ? Math.PI : 0, 0],
    );
  }
  for (const side of [-1, 1]) {
    const group = piece(
      side < 0 ? "left" : "right",
      new T.Vector3(side * 5.2, 1.75, 0),
      new T.Euler(0, side * 0.12, side * -0.48),
      0.33,
    );
    sides.push(group);
    floorJoint(group, side, false);
    const shape = new T.Shape();
    const nose = -depth / 2;
    const tail = depth / 2;
    const shoulder = (end: number, row: number) =>
      end * (depth / 2 - (endFinger(row) ? wall + joinClearance : 0));
    shape.moveTo(shoulder(-1, 0), bottom);
    shape.lineTo(shoulder(1, 0), bottom);
    for (let row = 0; row < fingerRows; row++) {
      const base = bottom + row * fingerHeight;
      if (row > 0) shape.lineTo(shoulder(1, row), base);
      shape.lineTo(shoulder(1, row), base + fingerHeight);
    }
    shape.lineTo(tail, axleY);
    shape.quadraticCurveTo(tail, axleY + 0.24, tail - 0.23, axleY + 0.24);
    shape.quadraticCurveTo(tail - 0.48, axleY + 0.23, tail - 0.55, rim + 0.12);
    shape.lineTo(nose + wall, rim);
    shape.lineTo(nose, rim);
    for (let row = fingerRows - 1; row >= 0; row--) {
      const base = bottom + row * fingerHeight;
      if (row < fingerRows - 1) shape.lineTo(shoulder(-1, row), base + fingerHeight);
      shape.lineTo(shoulder(-1, row), base);
    }
    shape.closePath();
    if (side === 1) {
      const hole = new T.Path();
      hole.absarc(-crankZ, crankY, 0.17, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
    const g = new T.ExtrudeGeometry(shape, { depth: wall, bevelEnabled: false, curveSegments: 12 });
    // The veneer grain follows the physical face and stays continuous around the ear and cutouts.
    const positions = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < positions.count; i++) {
      uv.setXY(i, (positions.getX(i) + depth / 2) / depth, positions.getY(i) / height);
    }
    solid(
      group,
      g.rotateY(Math.PI / 2),
      [wood, edge],
      side === 1 ? width / 2 - wall : -width / 2,
      0,
      0,
    );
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
    }
    // Keep the crank bore and hinge clear of decoration on both sides.
    const artworkBottom = crankY + 0.23;
    const artworkTop = rim - 0.22;
    artwork(
      group,
      art.side,
      [depth - 0.78, artworkTop - artworkBottom],
      [side * (width / 2 + 0.006), (artworkTop + artworkBottom) / 2, 0],
      [0, (side * Math.PI) / 2, 0],
    );
  }
  const mechanism = piece(
    "mechanism",
    new T.Vector3(0.52, 5.2, 0.58),
    new T.Euler(0.31, -0.24, 0.14),
  );
  const movement = catalogMovement();
  movement.position.y = bottom;
  movement.scale.setScalar(movementScale);
  mechanism.add(movement);

  const lidMount = piece(
    "lid",
    new T.Vector3(-0.3, 4.0, -4.0),
    new T.Euler(-0.48, 0.17, 0.13),
    0.23,
  );
  const lid = new T.Group();
  lid.position.set(0, axleY, axleZ);
  lidMount.add(lid);
  const lidWidth = width - 2 * wall - 0.07;
  const lidRear = 0.045;
  const lidDepth = depth - profile.inset - lidRear - 0.08;
  const lidCenter = lidRear + lidDepth / 2;
  const lidFront = lidRear + lidDepth;
  block(lid, [lidWidth, profile.lid, lidDepth], [0, 0, lidCenter], wood, 0.04);
  // A continuous, narrow gap stays clear of the ears on both sides when the lid closes.
  for (const y of [-profile.lid / 3, 0, profile.lid / 3])
    block(lid, [lidWidth - 0.04, 0.024, 0.016], [0, y, lidFront], edge, 0);
  for (const x of [-lidWidth / 2, lidWidth / 2]) {
    for (const y of [-profile.lid / 3, profile.lid / 3])
      block(lid, [0.012, 0.019, lidDepth - 0.065], [x, y, lidCenter], edge, 0);
  }
  for (const side of [-1, 1])
    rod(lid, 0.057, wall + 0.065, [side * (lidWidth / 2 + wall / 2), 0, 0], pin);
  if (profile.tab)
    block(lid, [0.83, profile.lid * 0.68, 0.23], [0, -0.013, lidFront - 0.035], wood, 0.04);
  artwork(
    lid,
    art.inner,
    [lidWidth - 0.15, lidDepth - 0.16],
    [0, -profile.lid / 2 - 0.006, lidCenter],
    [Math.PI / 2, 0, 0],
  );
  artwork(
    lid,
    art.top,
    [lidWidth - 0.17, lidDepth - 0.19],
    [0, profile.lid / 2 + 0.007, lidCenter],
    [-Math.PI / 2, 0, 0],
  );

  const crankMount = piece("crank", new T.Vector3(4.4, 1.25, 0.27), new T.Euler(0.64, -0.3, -0.46));
  const crank = new T.Group();
  crank.position.set(width / 2, crankY, crankZ);
  crankMount.add(crank);
  solid(crank, crankRod().scale(movementScale, movementScale, movementScale), steel, 0, 0, 0);
  const grip = rod(crank, 0.17, 0.64, [1.46, -0.8, 0], steel);
  rod(crank, 0.153, 0.042, [1.79, -0.8, 0], pin);

  // Project a contact shadow onto the tabletop already present in the room artwork.
  const tabletop = new T.Group();
  const shadows = document.createElement("canvas");
  shadows.width = shadows.height = 128;
  const context = shadows.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(57, 60, 16, 68, 64, 62);
    gradient.addColorStop(0, "#241509d9");
    gradient.addColorStop(0.52, "#2415098c");
    gradient.addColorStop(0.77, "#24150938");
    gradient.addColorStop(1, "#24150900");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    const map = new T.CanvasTexture(shadows);
    map.colorSpace = T.SRGBColorSpace;
    textures.add(map);
    const shadow = new T.Mesh(
      new T.PlaneGeometry(width * 1.73, depth * 1.83),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0.38, -0.02, -0.08);
    tabletop.add(shadow);
  }

  // Batch only static meshes. Movable pieces, artwork and the pointer target keep their transforms.
  function batch(group: T.Group) {
    const buckets = new Map<T.Material, T.BufferGeometry[]>();
    for (const child of [...group.children]) {
      if (!(child instanceof T.Mesh) || panelMaterials.has(child.material as T.Material)) continue;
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
  [base, front, back, ...sides, lid].forEach(batch);
  return { root, tabletop, parts, lid, crank, grip, materials, textures };
}
