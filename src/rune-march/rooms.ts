import * as T from 'three';
import type { Landmark } from './trailModels.ts';

const crossings = new URL('../../rune-march/art/crossings.webp', import.meta.url).href;
const depths = new URL('../../rune-march/art/depths.webp', import.meta.url).href;

// Each painting occupies one full-height third of an atlas.
const vistas = {
  vault: [crossings, 0, 0xcabaff],
  village: [crossings, 1, 0xffeed5],
  sky: [crossings, 2, 0xffe7cc],
  moon: [depths, 0, 0xff937d],
  spider: [depths, 1, 0xdd99ed],
  rift: [depths, 2, 0xccaaff],
} as const satisfies Record<Landmark | 'rift' | 'sky' | 'moon', readonly [string, number, number]>;
export type Room = keyof typeof vistas;

export function roomSky(room: Room) {
  const [url, panel] = vistas[room];
  const sky = document.createElement('div');
  sky.className = 'room-sky';
  sky.style.backgroundImage = 'url("' + url + '")';
  sky.style.backgroundPositionX = panel * 50 + '%';
  return sky;
}

function course(url: string) {
  const texture = new T.TextureLoader().load(url);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapT = T.RepeatWrapping;
  texture.repeat.y = 6;
  texture.anisotropy = 4;
  return texture;
}

// Keep one copy of each surface through all changes of realm and room.
export class Road {
  private stone = course(new URL('../../rune-march/art/flagstones.webp', import.meta.url).href);
  private timber = course(new URL('../../rune-march/art/timber.webp', import.meta.url).href);
  readonly material = new T.MeshLambertMaterial({ map: this.stone });

  enter(room: Room | undefined, tone: number) {
    this.material.map = room === 'sky' || room === 'village' ? this.timber : this.stone;
    this.material.color.setHex(room ? vistas[room][2] : tone);
  }
}
