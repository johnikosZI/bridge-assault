import clip from './ride-voice.bin?url'

// The family link supplies the key after #. The public build carries only ciphertext.
// Keep a working key on this device so home-screen launches can play the clips offline.
const savedKey = 'dino-ride:voice:v1'

export async function loadVoice() {
  const fromLink = new URLSearchParams(location.hash.slice(1)).get('voice')
  try {
    const hex = fromLink || localStorage.getItem(savedKey)
    if (!/^[a-f0-9]{32}$/.test(hex)) return
    const bytes = Uint8Array.from(hex.match(/../g), (pair) => parseInt(pair, 16))
    const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['decrypt'])
    const response = await fetch(clip)
    if (!response.ok) return
    const sealed = new Uint8Array(await response.arrayBuffer())
    const bank = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: sealed.subarray(0, 12) },
      key,
      sealed.subarray(12),
    )
    if (fromLink) {
      try {
        localStorage.setItem(savedKey, hex)
      } catch {
        /* Storage is optional. */
      }
    }
    return bank
  } catch {
    // Speech synthesis covers unavailable storage, missing assets and invalid links.
    return
  }
}
