import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Reference orientation: lid hinges behind the drum (-Z), handle on the right (+X).
// Local proportions reference the open kitten and sunshine photographs; these are render units.
export const shaft = { y: 13, z: -13 };
export function catalogMovement() {
  const buckets = new Map<T.Material, T.BufferGeometry[]>();
  const finish = (color: number, metalness: number, roughness: number) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const casting = finish(0x54514d, 0.64, 0.48);
  const nickel = finish(0xe4ddd2, 0.87, 0.27);
  const steel = finish(0x737779, 0.83, 0.31);
  const combSteel = finish(0xa6a7a5, 0.88, 0.32);
  const drumMetal = finish(0xd8c9af, 0.91, 0.24);
  const black = finish(0x363533, 0.52, 0.45);
  function add(g: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
    const geometry = g.index ? g.toNonIndexed() : g;
    if (geometry !== g) g.dispose();
    geometry.translate(x, y, z);
    const group = buckets.get(mat) ?? [];
    group.push(geometry);
    buckets.set(mat, group);
  }
  function block(
    mat: T.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) {
    add(new T.BoxGeometry(w, h, d), mat, x, y, z);
  }
  function rod(
    mat: T.Material,
    r: number,
    len: number,
    x: number,
    y: number,
    z: number,
    axis: "x" | "y" | "z",
  ) {
    const g = new T.CylinderGeometry(r, r, len, 32);
    if (axis === "x") g.rotateZ(Math.PI / 2);
    if (axis === "z") g.rotateX(Math.PI / 2);
    add(g, mat, x, y, z);
  }
  function screw(x: number, y: number, z: number, r: number) {
    const dome = new T.SphereGeometry(r, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    dome.scale(1, 0.42, 1);
    add(dome, nickel, x, y, z);
    for (const angle of [0.35, 0.35 + Math.PI / 2]) {
      const slot = new T.BoxGeometry(r * 1.12, 0.16, r * 0.19).rotateY(angle);
      add(slot, black, x, y + r * 0.4, z);
    }
  }
  // Bevelled pressed chassis, narrowed around the two shaft bearings.
  const contour = new T.Shape();
  const outline = [
    [-23, -14],
    [-20, -17],
    [20, -17],
    [23, -14],
    [23, 12],
    [19, 16],
    [13, 16],
    [12, 18],
    [-18, 18],
    [-23, 13],
  ];
  outline.forEach(([x, z], i) => (i ? contour.lineTo(x, -z) : contour.moveTo(x, -z)));
  contour.closePath();
  const plate = new T.ExtrudeGeometry(contour, {
    depth: 1.35,
    bevelEnabled: true,
    bevelThickness: 0.4,
    bevelSize: 0.65,
    bevelSegments: 2,
  });
  add(plate.rotateX(-Math.PI / 2), casting, 0, 0.45, 0);
  // One transverse worm shaft drives the toothed rear flange of the longitudinal drum.
  rod(nickel, 0.72, 44, 10, shaft.y, shaft.z, "x");
  for (const x of [-4, 21]) {
    rod(casting, 1.9, 10.8, x, 7.3, shaft.z, "y");
    rod(steel, 2.1, 1.1, x, 13.1, shaft.z, "y");
    screw(x, 13.65, shaft.z, 1.3);
  }
  const helix = Array.from(
    { length: 97 },
    (_, i) =>
      new T.Vector3(
        (i / 96 - 0.5) * 8,
        Math.sin((i * Math.PI) / 6) * 1.12,
        Math.cos((i * Math.PI) / 6) * 1.12,
      ),
  );
  add(
    new T.TubeGeometry(new T.CatmullRomCurve3(helix), 96, 0.34, 6, false),
    steel,
    9,
    shaft.y,
    shaft.z,
  );
  const cx = 9,
    cy = 7.6,
    r = 5.45;
  rod(drumMetal, r, 22, cx, cy, 1.7, "z");
  for (const z of [-9.6, 13]) rod(steel, r + 0.12, 1, cx, cy, z, "z");
  for (const z of [-14.6, 15.2]) {
    block(casting, 5.3, 5.8, 2.4, cx, 4.6, z);
    rod(steel, 1.4, 3, cx, cy, z, "z");
  }
  rod(black, 5, 1.85, cx, cy, -12.3, "z");
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    add(
      new T.BoxGeometry(0.52, 0.85, 1.8).rotateZ(-a),
      steel,
      cx + 5 * Math.sin(a),
      cy + 5 * Math.cos(a),
      -12.3,
    );
  }
  // Pins lie in parallel note tracks, with individual angular offsets around the drum.
  for (let track = 0; track < 18; track++) {
    for (let beat = 0; beat < 4; beat++) {
      const a = track * 2.39 + beat * (1.46 + (track % 3) * 0.065);
      add(
        new T.CylinderGeometry(0.21, 0.32, 0.78, 12).rotateZ(-a),
        nickel,
        cx + (r + 0.26) * Math.sin(a),
        cy + (r + 0.26) * Math.cos(a),
        -8.5 + track * 1.21,
      );
    }
  }
  // Solid screwed heel on the left, with slender spring fingers reaching the cylinder.
  block(steel, 7.4, 4.6, 24, -17.4, 4.2, 1.7);
  for (let i = 0; i < 18; i++) {
    const z = -8.9 + i * 1.24,
      length = 17.8 + i * 0.055;
    add(
      new RoundedBoxGeometry(length, 0.48, 1.05, 1, 0.09).rotateZ(0.071),
      combSteel,
      -14 + length / 2,
      6.93,
      z,
    );
  }
  for (const z of [-5.3, 9]) screw(-17.7, 6.5, z, 2.65);
  for (const [x, z] of [
    [-18, -13],
    [19, 11],
  ])
    screw(x, 1.95, z, 1.7);
  const group = new T.Group();
  for (const [mat, parts] of buckets) {
    const geometry = mergeGeometries(parts)!;
    parts.forEach((g) => g.dispose());
    const mesh = new T.Mesh(geometry, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

// A bent round rod with a cylindrical grip, as seen emerging from the right wall.
export function crankRod() {
  const path = new T.CurvePath<T.Vector3>();
  const v = (x: number, y: number) => new T.Vector3(x, y, 0);
  path.add(new T.LineCurve3(v(0, 0), v(3, 0)));
  path.add(new T.QuadraticBezierCurve3(v(3, 0), v(5, 0), v(5, -2)));
  path.add(new T.LineCurve3(v(5, -2), v(5, -6)));
  path.add(new T.QuadraticBezierCurve3(v(5, -6), v(5, -8), v(7, -8)));
  path.add(new T.LineCurve3(v(7, -8), v(13, -8)));
  return new T.TubeGeometry(path, 34, 0.86, 12, false);
}
