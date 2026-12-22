import * as T from "three";
import { createEngravedPanel } from "./surface-textures";

// Draw the original atelier emblem and engraved ornaments in texture space. The
// physical box is the same on every device; no catalog photograph is projected onto it.
export function createAssemblyArtwork(anisotropy: number) {
  function texture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement("canvas");
    canvas.width = width * 3;
    canvas.height = height * 3;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Artwork texture unavailable");
    ctx.scale(3, 3);
    draw(ctx);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = anisotropy;
    return map;
  }
  const inner = texture(512, 336, (art) => {
    const artGradient = art.createRadialGradient(256, 146, 20, 256, 168, 300);
    artGradient.addColorStop(0, "#172b32");
    artGradient.addColorStop(0.56, "#10222b");
    artGradient.addColorStop(1, "#0a141c");
    art.fillStyle = artGradient;
    art.fillRect(0, 0, 512, 336);
    art.strokeStyle = "rgba(232,193,122,.82)";
    art.lineWidth = 2;
    art.strokeRect(17, 17, 478, 302);
    art.strokeStyle = "rgba(232,193,122,.44)";
    art.strokeRect(25, 25, 462, 286);
    art.strokeStyle = "rgba(238,197,123,.82)";
    art.lineWidth = 3;
    art.beginPath();
    art.arc(256, 126, 66, 0, Math.PI * 2);
    art.stroke();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      art.beginPath();
      art.moveTo(256 + Math.cos(a) * 75, 126 + Math.sin(a) * 75);
      art.lineTo(256 + Math.cos(a) * 86, 126 + Math.sin(a) * 86);
      art.stroke();
    }
    // Original music-box emblem: compact enough to read as a logo, not product artwork.
    art.lineWidth = 4;
    art.beginPath();
    art.moveTo(221, 135);
    art.lineTo(256, 145);
    art.lineTo(291, 135);
    art.lineTo(291, 163);
    art.lineTo(256, 174);
    art.lineTo(221, 163);
    art.closePath();
    art.stroke();
    art.beginPath();
    art.moveTo(224, 132);
    art.lineTo(224, 100);
    art.lineTo(273, 90);
    art.lineTo(289, 101);
    art.lineTo(289, 132);
    art.stroke();
    art.lineWidth = 3;
    art.beginPath();
    art.moveTo(253, 103);
    art.lineTo(253, 127);
    art.lineTo(265, 124);
    art.stroke();
    art.fillStyle = "#f3d59e";
    art.beginPath();
    art.arc(247, 130, 6, 0, Math.PI * 2);
    art.fill();
    for (let i = 0; i < 18; i++) {
      const a = i * 2.399;
      const r = 102 + (i % 4) * 12;
      art.beginPath();
      art.arc(
        256 + Math.cos(a) * r,
        126 + Math.sin(a) * r * 0.42,
        i % 3 ? 1.3 : 2.3,
        0,
        Math.PI * 2,
      );
      art.fill();
    }
    art.font = "600 28px Georgia, serif";
    art.textAlign = "center";
    art.letterSpacing = "3px";
    art.fillText("CUTIUȚA MAGICĂ", 256, 245);
    art.font = "italic 15px Georgia, serif";
    art.letterSpacing = "1px";
    art.fillStyle = "rgba(246,229,194,.82)";
    art.fillText("o poveste în fiecare notă", 256, 273);
  });

  const engraving = (width: number, height: number, columns: number) =>
    createEngravedPanel({ width, height, columns, color: "#573019", anisotropy });
  return {
    inner,
    front: engraving(512, 250, 2),
    side: engraving(420, 230, 2),
    top: engraving(512, 402, 2),
  };
}
