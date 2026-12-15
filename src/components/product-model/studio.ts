import * as T from "three";

const palettes = {
  moonlit: { sky: "#111526", glow: "#4e516e", wood: "#52372d", rim: "#a48960", lights: "#c9cbff" },
  sunlight: { sky: "#25171e", glow: "#885035", wood: "#653c2d", rim: "#cd9c59", lights: "#ffd394" },
  autumn: { sky: "#190e19", glow: "#683122", wood: "#342123", rim: "#945333", lights: "#ffab63" },
  library: { sky: "#111626", glow: "#3f3550", wood: "#4f2c26", rim: "#ae7949", lights: "#aaa5ff" },
  winter: { sky: "#0c1826", glow: "#375362", wood: "#283541", rim: "#7d9ba4", lights: "#b3d6ef" },
};

type StudioTheme = keyof typeof palettes;

export function isStudioTheme(value: unknown): value is StudioTheme {
  return typeof value === "string" && Object.hasOwn(palettes, value);
}

function backdrop(palette: (typeof palettes)[StudioTheme]) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 640;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(420, 270, 15, 350, 280, 525);
  gradient.addColorStop(0, palette.glow);
  gradient.addColorStop(0.65, palette.sky);
  gradient.addColorStop(1, "#080a13");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 29; i++) {
    const x = 25 + ((i * 197) % 720);
    const y = 28 + ((i * 137 + 13) % 525);
    const size = i % 4 === 0 ? 9 : 2 + (i % 3);
    if (x > 278 && x < 495 && y > 135) continue;
    const light = ctx.createRadialGradient(x, y, 0, x, y, size);
    light.addColorStop(0, palette.lights + (size > 5 ? "68" : "92"));
    light.addColorStop(1, palette.lights + "00");
    ctx.fillStyle = light;
    ctx.fillRect(x - size, y - size, size * 2, size * 2);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function stageGrain() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 384;
  const ctx = canvas.getContext("2d")!;
  const tone = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  tone.addColorStop(0, "#c8b7a4");
  tone.addColorStop(0.55, "#91857a");
  tone.addColorStop(1, "#c8bfb6");
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = -8; y < 388; y += 0.9) {
    ctx.beginPath();
    ctx.strokeStyle = `rgba(52,37,29,${0.04 + 0.15 * Math.abs(Math.sin(y * 3.19))})`;
    for (let x = 0; x <= 384; x += 8) {
      ctx.lineTo(x, y + 3.6 * Math.sin(x / 85 + y / 22) + 1.4 * Math.sin(x / 23 + y / 14));
    }
    ctx.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Fixed set in world space; the turntable controls only the catalog product. */
export function createProductStudio(theme: StudioTheme, scale: number, x: number, y: number) {
  const color = palettes[theme];
  const group = new T.Group();
  group.position.set(x, y, 0);
  group.scale.setScalar(scale);
  const matte = (color: string, roughness = 0.84) =>
    new T.MeshStandardMaterial({ color, roughness });
  const wood = new T.MeshStandardMaterial({
    color: color.wood,
    roughness: 0.68,
    map: stageGrain(),
  });
  const metal = new T.MeshStandardMaterial({ color: color.rim, metalness: 0.63, roughness: 0.45 });
  const light = new T.MeshBasicMaterial({ color: color.lights, toneMapped: false });
  const paper = matte(theme === "winter" ? "#75858c" : "#8e694e");
  const orb = new T.SphereGeometry(1, 24, 16);
  const block = new T.BoxGeometry(1, 1, 1);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 64);

  function mesh(
    geometry: T.BufferGeometry,
    mat: T.Material,
    xyz: [number, number, number],
    size: [number, number, number],
  ) {
    const piece = new T.Mesh(geometry, mat);
    piece.position.set(...xyz);
    piece.scale.set(...size);
    group.add(piece);
    return piece;
  }

  mesh(cylinder, wood, [0, -0.035, 0], [0.68, 0.068, 0.59]).receiveShadow = true;
  mesh(cylinder, metal, [0, -0.063, 0], [0.682, 0.012, 0.591]);
  mesh(cylinder, wood, [0, -0.101, 0], [0.65, 0.065, 0.57]);
  const desk = mesh(block, wood, [0, -0.165, -0.25], [3.8, 0.06, 2.4]);
  desk.receiveShadow = true;
  const inlay = mesh(new T.TorusGeometry(0.59, 0.0019, 8, 80), metal, [0, -0.002, 0], [1, 0.87, 1]);
  inlay.rotation.x = -Math.PI / 2;

  if (theme === "library" || theme === "sunlight") {
    const bindings =
      theme === "library" ? ["#493043", "#253d43", "#493438"] : ["#6f3a43", "#594034", "#7a5141"];
    for (let i = 0; i < bindings.length; i++) {
      const x = -0.63 + i * 0.022;
      const y = i * 0.085 - 0.13;
      const size = 0.31 - i * 0.015;
      const cover = matte(bindings[i]);
      mesh(block, paper, [x, y + 0.04, -0.62], [size, 0.057, 0.27]);
      for (const offset of [0, 0.078])
        mesh(block, cover, [x, y + offset, -0.62], [size + 0.025, 0.012, 0.29]);
      mesh(block, cover, [x, y + 0.04, -0.482], [size + 0.01, 0.076, 0.024]);
      for (const band of [-0.29, -0.23, 0.24, 0.3])
        mesh(block, metal, [x + band * size, y + 0.04, -0.468], [0.006, 0.05, 0.004]);
    }
  }

  if (theme === "moonlit" || theme === "winter") {
    // A window frame, moon and faceted silhouettes echo the print without obscuring it.
    const width = theme === "winter" ? 0.31 : 0.27;
    const x = -0.64;
    const windowColor = new T.MeshBasicMaterial({
      color: theme === "winter" ? "#182d41" : "#232b48",
    });
    mesh(new T.CircleGeometry(width, 64), windowColor, [x, 0.48, -1.006], [1, 1.15, 1]);
    mesh(new T.TorusGeometry(width, 0.011, 8, 64), metal, [x, 0.48, -0.99], [1, 1.15, 1]);
    mesh(new T.TorusGeometry(width - 0.022, 0.003, 8, 64), metal, [x, 0.48, -0.985], [1, 1.15, 1]);
    mesh(orb, light, [x - 0.085, 0.61, -1.003], [0.064, 0.064, 0.01]);
    const peak = new T.ConeGeometry(1, 1, 5);
    for (let i = 0; i < 4; i++) {
      mesh(
        peak,
        i % 2 ? paper : wood,
        [x - 0.12 + i * 0.08, 0.38, -1.003 + i * 0.003],
        [0.061 + i * 0.004, 0.2 + (i % 3) * 0.06, 0.004],
      );
    }
    mesh(block, metal, [x, 0.34, -0.98], [width * 1.8, 0.009, 0.01]);
    mesh(block, metal, [x, 0.48, -0.98], [0.007, width * 2.27, 0.01]);
  }

  if (theme === "autumn") {
    const pumpkin = matte("#a35021", 0.62);
    for (const [px, pz, radius] of [
      [-0.58, -0.55, 0.15],
      [-0.72, -0.73, 0.09],
    ]) {
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        mesh(
          orb,
          pumpkin,
          [
            px + Math.sin(angle) * radius * 0.38,
            radius * 0.64 - 0.135,
            pz + Math.cos(angle) * radius * 0.38,
          ],
          [radius * 0.55, radius * 0.64, radius * 0.55],
        );
      }
      mesh(cylinder, wood, [px, radius * 1.28 - 0.135, pz], [0.013, 0.035, 0.013]).rotation.z =
        0.23;
    }
  }

  const lampX = 0.52;
  const lampZ = -0.73;
  const lampY = theme === "library" ? 0.43 : -0.019;
  mesh(cylinder, metal, [lampX, lampY - 0.105, lampZ], [0.084, 0.021, 0.084]);
  mesh(cylinder, metal, [lampX, lampY + 0.108, lampZ], [0.086, 0.024, 0.086]);
  mesh(orb, light, [lampX, lampY, lampZ], [0.031, 0.068, 0.031]);
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    mesh(
      cylinder,
      metal,
      [lampX + Math.cos(angle) * 0.069, lampY, lampZ + Math.sin(angle) * 0.069],
      [0.005, 0.22, 0.005],
    );
  }
  if (theme === "library") {
    const cord = mesh(cylinder, metal, [lampX, lampY + 0.37, lampZ], [0.004, 0.53, 0.004]);
    cord.rotation.z = -0.04;
    const crystal = new T.MeshStandardMaterial({
      color: "#514987",
      metalness: 0.32,
      roughness: 0.23,
    });
    mesh(new T.IcosahedronGeometry(0.059, 0), crystal, [0.52, -0.036, -0.73], [1, 1.7, 1]);
  }
  const glow = new T.PointLight(color.lights, 1.5 * scale * scale, scale * 1.55, 2);
  glow.position.set(lampX, lampY, lampZ);
  group.add(glow);
  return { group, background: backdrop(color) };
}
