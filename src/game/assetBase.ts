// Built modules live in assets/ alongside the public asset directories.
export const GAME_ASSET_BASE = import.meta.env.DEV
  ? import.meta.env.BASE_URL
  : new URL(/* @vite-ignore */ '..', import.meta.url).href;
