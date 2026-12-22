/// <reference types="vite/client" />

// The leaderboard's own name check is plain JavaScript, shared with the page for names in links
declare module '*/nameFilter.mjs' {
  export function checkName(raw: unknown): { name: string; error?: undefined } | { name?: undefined; error: string };
}
