// The first vista is also the original home-screen valley. Static URLs let
// Vite fingerprint every illustration and keep them in the offline bundle.
export const worldArt = [
  new URL('../../rune-march/art/vale.webp', import.meta.url).href,
  new URL('../../rune-march/art/frostwild.webp', import.meta.url).href,
  new URL('../../rune-march/art/cinderlands.webp', import.meta.url).href,
  new URL('../../rune-march/art/gloam.webp', import.meta.url).href,
  new URL('../../rune-march/art/carnival.webp', import.meta.url).href,
  new URL('../../rune-march/art/sunken.webp', import.meta.url).href,
  new URL('../../rune-march/art/moonfall.webp', import.meta.url).href,
  new URL('../../rune-march/art/eclipse.webp', import.meta.url).href,
];

const mist = ['', '#214965', '#361025', '#0c273a', '#391938', '#052c4c', '#291545', '#1f1931'];

// The distant portal sits below the skyline. Bound the image height on
// very tall or short screens so the horizon stays clear of the HUD.
export function paintWorld(element: HTMLElement, realm: number) {
  element.style.filter = realm ? 'none' : '';
  element.style.background = realm
    ? `url("${worldArt[realm]}") center top / 100% clamp(52cqh, 106cqw, 67cqh) no-repeat ${mist[realm]}`
    : '';
}
