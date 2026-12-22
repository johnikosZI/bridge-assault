// Canvas painting for Titan's Reach. No game imports, so textures.ts can use it freely.

/** Wet slate under the shared paving: verdigris runs, standing water, a bronze inlay per lane and barnacles by the curbs. */
export function drawTitanDeck(ctx: CanvasRenderingContext2D, S: number, lanes: number[]) {
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * S, y = Math.random() * S, w = 40 + Math.random() * 90;
    ctx.fillStyle = i % 3 ? 'rgba(16,38,40,0.13)' : 'rgba(170,196,178,0.09)';
    ctx.fillRect(x - w / 2, y, w, 62);
  }
  // Every lane carries a worn bronze strip with a wave cut into it.
  for (const f of lanes) {
    const x = f * S;
    ctx.fillStyle = 'rgba(28, 50, 50, 0.32)';
    ctx.fillRect(x - 15, 0, 30, S);
    ctx.strokeStyle = 'rgba(206, 146, 74, 0.5)';
    ctx.lineWidth = 3;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + s * 15, 0);
      ctx.lineTo(x + s * 15, S);
      ctx.stroke();
    }
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let y = 0; y <= S; y += 8) ctx.lineTo(x + 7 * Math.sin(y / S * Math.PI * 16), y);
    ctx.stroke();
  }
  // Puddles: a dark bed with the sky's light along one lip.
  for (let i = 0; i < 9; i++) {
    const x = 60 + Math.random() * (S - 120), y = 40 + Math.random() * (S - 80), rx = 24 + Math.random() * 40, ry = 8 + Math.random() * 13;
    ctx.fillStyle = 'rgba(12, 40, 46, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(196, 232, 218, 0.4)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y, rx * 0.9, ry * 0.8, 0, Math.PI * 1.08, Math.PI * 1.7);
    ctx.stroke();
  }
  for (let i = 0; i < 130; i++) {
    const near = Math.random() ** 2 * 74, x = i % 2 ? 32 + near : S - 32 - near, y = Math.random() * S, r = 2 + Math.random() * 4;
    ctx.fillStyle = '#93a596';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17292c';
    ctx.fillRect(x - r * 0.3, y - r * 0.3, r * 0.6, r * 0.6);
  }
}

/** A tiling web of foam. Strokes near an edge are drawn again on the far side, so the sea shows no seams. */
export function drawFoam(ctx: CanvasRenderingContext2D, S: number) {
  ctx.lineCap = ctx.lineJoin = 'round';
  for (let i = 0; i < 54; i++) {
    const path: [number, number][] = [];
    let x = Math.random() * S, y = Math.random() * S, a = Math.random() * Math.PI * 2;
    for (let k = 0; k < 9; k++) {
      path.push([x, y]);
      a += 0.35 + Math.random() * 0.75;
      x += Math.cos(a) * 13;
      y += Math.sin(a) * 8;
    }
    ctx.strokeStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.6})`;
    ctx.lineWidth = 1 + Math.random() * 3.6;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      ctx.beginPath();
      for (const [px, py] of path) ctx.lineTo(px + ox, py + oy);
      ctx.stroke();
    }
  }
}
