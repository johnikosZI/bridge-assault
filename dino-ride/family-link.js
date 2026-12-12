// Read only the fragment from a link to this game. Never navigate to pasted text.
export function familyKey(text, page) {
  try {
    const link = new URL(text.trim())
    const home = new URL('./', page)
    if (link.origin !== home.origin || link.pathname.replace(/index\.html$/, '') !== home.pathname) return
    const key = new URLSearchParams(link.hash.slice(1)).get('voice')
    if (/^[a-f0-9]{32}$/.test(key)) return key
  } catch {
    // Incomplete link.
  }
}
