import type { SaveData, TrailId, Trophy } from './types';

interface Trail {
  id: TrailId;
  trophy: Trophy;
  name: string;
  edge: string;
  color: string;
  highlight: string;
}

export const TRAILS: readonly Trail[] = [
  {id: 'dust', trophy: 'mesa', name: 'Prospector’s Dust', edge: '#704423', color: '#e6a952', highlight: '#fff0ac'},
  {id: 'cinder', trophy: 'forge', name: 'Cinder Trail', edge: '#912831', color: '#ff6532', highlight: '#ffdc77'},
  {id: 'wake', trophy: 'horns', name: 'Sovereign’s Wake', edge: '#17648d', color: '#69d9ff', highlight: '#f1ffff'},
  {id: 'spores', trophy: 'spore', name: 'Spore Drift', edge: '#456536', color: '#abef68', highlight: '#ecffa8'},
  {id: 'standard', trophy: 'crown', name: 'Crimson Standard', edge: '#732e50', color: '#f66387', highlight: '#ffe29d'},
  {id: 'wisps', trophy: 'lantern', name: 'Restless Wisps', edge: '#3b3f86', color: '#8dffd0', highlight: '#f0fff8'},
  {id: 'tide', trophy: 'titanMask', name: 'Riptide', edge: '#0f5a66', color: '#4fd8d0', highlight: '#ffe3b0'},
];

export function ownedTrail(save: SaveData, id: TrailId | null | undefined) {
  return TRAILS.find(t => t.id === id && save.trophies?.includes(t.trophy));
}

// One painted strip serves as both the in-game texture and the wardrobe swatch.
const swatches = new Map<TrailId, HTMLCanvasElement>();
export function trailSwatch(id: TrailId): HTMLCanvasElement {
  const cached = swatches.get(id);
  if (cached) return cached;
  const trail = TRAILS.find(t => t.id === id)!;
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  for (const side of [-1, 1]) {
    const x = 96 + 38 * side;
    for (const [width, color] of [[19, trail.edge], [13, trail.color], [4, trail.highlight]] as const) {
      const fade = ctx.createLinearGradient(0, 0, 0, 256);
      fade.addColorStop(0, color);
      fade.addColorStop(.65, color);
      fade.addColorStop(1, color + '00');
      ctx.strokeStyle = fade;
      ctx.lineWidth = width;
      // The wisps never join into a line, and the tide is drawn as waves below
      if (id === 'wisps' && width === 19) ctx.globalAlpha = 0.5;
      ctx.setLineDash(id === 'dust' ? [14, 10] : id === 'spores' ? [4, 14] : []);
      ctx.lineCap = id === 'dust' || id === 'spores' ? 'round' : 'butt';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      if (id === 'cinder') {
        for (let y = 8; y <= 256; y += 8) ctx.lineTo(x + side * (y * .07 + 7 * Math.sin(y / 23)), y);
      } else if (id === 'wisps') {
        for (let y = 6; y <= 256; y += 6) ctx.lineTo(x + side * (y * .05 + 9 * Math.sin(y / 26)), y);
      } else if (id === 'tide') {
        for (let y = 4; y <= 256; y += 4) ctx.lineTo(x + side * (y * .06 + 8 * Math.abs(Math.sin(y / 21))), y);
      } else {
        ctx.bezierCurveTo(x, 110, x + side * 24, 180, x + side * 20, 256);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.setLineDash([]);
    for (let i = 0; i < 8; i++) {
      const y = 12 + i * 30;
      const px = x + side * (16 + (i % 3) * 9 + i);
      ctx.fillStyle = i % 2 ? trail.color : trail.highlight;
      ctx.globalAlpha = 1 - i / 10;
      ctx.beginPath();
      if (id === 'dust' || id === 'spores') ctx.ellipse(px, y, id === 'dust' ? 6 : 4, 4, 0, 0, Math.PI * 2);
      else if (id === 'standard') {
        ctx.moveTo(x, y + 12); ctx.lineTo(x + side * 21, y);
        ctx.lineTo(x + side * 21, y + 7); ctx.lineTo(x, y + 20); ctx.closePath();
      } else if (id === 'wisps') {
        // Little ghosts: a round head and a tail that curls away behind
        ctx.arc(px, y, 5.5, Math.PI, 0);
        ctx.quadraticCurveTo(px + 5, y + 9, px + side * 7, y + 17);
        ctx.quadraticCurveTo(px - 4, y + 11, px - 5.5, y);
        ctx.closePath();
      } else if (id === 'tide') {
        // Breaking crests, open towards the squad
        ctx.arc(px - side * 3, y, 9, side > 0 ? -1.7 : Math.PI - .9, side > 0 ? .9 : Math.PI + 1.7);
        ctx.arc(px - side * 7, y, 9, side > 0 ? .7 : Math.PI + 1.5, side > 0 ? -1.5 : Math.PI - .7, true);
        ctx.closePath();
      } else {
        ctx.moveTo(px, y - 11);
        ctx.lineTo(px + 5, y);
        ctx.lineTo(px - side * 3, y + (id === 'cinder' ? 16 : 8));
        ctx.lineTo(px - 4, y + 2);
        ctx.closePath();
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  swatches.set(id, canvas);
  return canvas;
}
const images = new Map<TrailId, string>();
export function trailImage(id: TrailId): string {
  if (!images.has(id)) images.set(id, trailSwatch(id).toDataURL());
  return images.get(id)!;
}
