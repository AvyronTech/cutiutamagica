import * as T from "three";

/** Decode the reference veneer only when the visitor starts the 3D scene. */
export async function loadWoodVeneer(): Promise<HTMLImageElement | undefined> {
  const image = new Image();
  image.src = "/atelier/construction/wood-veneer-v2.webp";
  try {
    await image.decode();
    return image;
  } catch {
    return undefined;
  }
}

/** Directional natural veneer, shared by the demonstration and the configurator. */
export function createWoodGrain(anisotropy: number, veneer?: HTMLImageElement) {
  if (veneer) {
    const texture = new T.Texture(veneer);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = anisotropy;
    texture.needsUpdate = true;
    return texture;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) throw Error("Wood texture unavailable");
  const { width, height } = canvas;
  const pixels = context.createImageData(width, height);
  function hash(value: number, salt: number) {
    const bits = Math.imul(value ^ salt, 0x45d9f3b);
    return (Math.imul(bits ^ (bits >>> 16), 0x45d9f3b) >>> 0) / 0xffffffff;
  }
  function noise(value: number, salt: number) {
    const row = Math.floor(value);
    const f = value - row;
    return T.MathUtils.lerp(hash(row, salt), hash(row + 1, salt), f * f * (3 - 2 * f)) - 0.5;
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const fiber = y + 6 * Math.sin(x / 190 + y / 85) + 1.7 * Math.sin(x / 65 + y / 110);
      const broad = noise(fiber / 28 + x / 500, 23) * 23;
      const lines = noise(fiber / 5.5, 61) * 18 + noise(fiber / 2.2, 97) * 11;
      const pores = noise(fiber + x / 150, 173) * 7;
      const detail = (hash(y * width + x, 101) - 0.5) * 4;
      const tint = broad + lines + pores + detail;
      const index = (y * width + x) * 4;
      pixels.data[index] = 224 + tint;
      pixels.data[index + 1] = 210 + tint;
      pixels.data[index + 2] = 192 + tint;
      pixels.data[index + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

/** Recreates the repeated circular, diamond and leaf engraving shared by the wooden models.
 * It is rendered as transparent crisp linework over the physical veneer, rather than a
 * low-resolution photograph containing the color, lighting and grain of a different box.
 */
export function createEngravedPanel({
  width,
  height,
  columns,
  color,
  anisotropy,
}: {
  width: number;
  height: number;
  columns: number;
  color: string;
  anisotropy: number;
}) {
  const canvas = document.createElement("canvas");
  canvas.width = width * 3;
  canvas.height = height * 3;
  const context = canvas.getContext("2d");
  if (!context) throw Error("Engraving texture unavailable");
  const ctx: CanvasRenderingContext2D = context;
  ctx.scale(3, 3);
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 2.7;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const cell = width / columns;
  const centerY = height / 2;
  function leaf(x: number, y: number, rotation: number, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(6, -14, 17, -15, 20, -7);
    ctx.bezierCurveTo(25, 4, 17, 15, 4, 15);
    ctx.bezierCurveTo(13, 7, 9, 2, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  function dot(x: number, y: number, radius = 2.6) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  function diamond(x: number, y: number, scale: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(0, -42);
    ctx.quadraticCurveTo(13, -13, 42, 0);
    ctx.quadraticCurveTo(13, 13, 0, 42);
    ctx.quadraticCurveTo(-13, 13, -42, 0);
    ctx.quadraticCurveTo(-13, -13, 0, -42);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, 14);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.moveTo(0, -7);
    ctx.lineTo(0, 7);
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < columns; i++) {
    const x = (i + 0.25) * cell;
    const radius = Math.min(cell * 0.235, height * 0.255);
    const scale = radius / 52;
    ctx.beginPath();
    ctx.arc(x, centerY, radius, 0, Math.PI * 2);
    ctx.stroke();
    for (const [dx, dy, angle] of [
      [-1, -1, 0],
      [1, -1, Math.PI / 2],
      [1, 1, Math.PI],
      [-1, 1, (3 * Math.PI) / 2],
    ]) {
      leaf(x + dx * radius * 0.67, centerY + dy * radius * 0.73, angle, scale * 1.19);
    }
    for (const dx of [-1, 1])
      for (const dy of [-1, 1])
        dot(x + dx * radius * 0.14, centerY + dy * radius * 0.14, 2.7 * scale);
    const diamondX = x + cell * 0.5;
    diamond(diamondX, centerY, scale * 1.16);
    for (const [dx, dy, angle] of [
      [-1, -1, Math.PI / 2],
      [1, -1, Math.PI],
      [1, 1, (3 * Math.PI) / 2],
      [-1, 1, 0],
    ]) {
      leaf(diamondX + dx * radius * 0.72, centerY + dy * radius * 0.87, angle, scale * 0.88);
    }
    for (const sign of [-1, 1]) {
      const edgeY = centerY + sign * radius * 1.87;
      ctx.beginPath();
      ctx.moveTo(x - cell * 0.25, edgeY);
      ctx.quadraticCurveTo(x, centerY + sign * radius * 0.57, x + cell * 0.25, edgeY);
      ctx.quadraticCurveTo(diamondX, centerY + sign * radius * 0.57, diamondX + cell * 0.25, edgeY);
      ctx.stroke();
      leaf(x - radius * 0.59, edgeY - sign * 8, sign > 0 ? Math.PI : 0, scale * 0.88);
      leaf(
        x + radius * 0.33,
        edgeY - sign * 8,
        sign > 0 ? Math.PI * 1.5 : Math.PI / 2,
        scale * 0.88,
      );
      diamond(diamondX, centerY + sign * radius * 1.4, scale * 0.29);
      dot(x, edgeY, 2.5 * scale);
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = anisotropy;
  return map;
}
