import * as T from "three";

// Draw the original atelier emblem and engraved ornaments in texture space. The
// physical box is the same on every device; no catalog photograph is projected onto it.
export function createAssemblyArtwork(anisotropy: number) {
  function texture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Artwork texture unavailable");
    ctx.scale(2, 2);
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

  function ornament(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    for (const signX of [-1, 1]) {
      for (const signY of [-1, 1]) {
        ctx.save();
        ctx.scale(signX, signY);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(13, 30, 42, 4, 36, 27);
        ctx.bezierCurveTo(30, 49, 56, 49, 60, 28);
        ctx.bezierCurveTo(64, 12, 49, 8, 48, 19);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(17, 18);
        ctx.bezierCurveTo(4, 16, 5, 34, 20, 42);
        ctx.bezierCurveTo(29, 27, 24, 21, 17, 18);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(39, 38);
        ctx.bezierCurveTo(25, 50, 37, 66, 50, 66);
        ctx.bezierCurveTo(53, 49, 46, 41, 39, 38);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(13, 0);
    ctx.lineTo(0, 13);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
  function engraving(width: number, height: number, columns: number, rows: number) {
    return texture(width, height, (ctx) => {
      ctx.strokeStyle = "#bb905a";
      ctx.fillStyle = "#b98b51";
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = 0.83;
      ctx.shadowColor = "#301b12b8";
      ctx.shadowBlur = 1.2;
      ctx.shadowOffsetY = 1;
      ctx.strokeRect(12, 12, width - 24, height - 24);
      ctx.lineWidth = 0.8;
      ctx.strokeRect(19, 19, width - 38, height - 38);
      ctx.lineWidth = 2.2;
      const cellWidth = (width - 48) / columns;
      const cellHeight = (height - 48) / rows;
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          ornament(
            ctx,
            24 + (column + 0.5) * cellWidth,
            24 + (row + 0.5) * cellHeight,
            Math.min(cellWidth, cellHeight) / 140,
          );
        }
      }
    });
  }
  return {
    inner,
    front: engraving(512, 286, 3, 2),
    side: engraving(420, 286, 2, 2),
    top: engraving(512, 402, 3, 2),
  };
}
