import { familyKey } from './family-link.js'
import clip from './ride-voice.bin?url'

// The family link supplies the key after #. The public build carries only ciphertext.
// Keep a working key on this device so home-screen launches can play the clips offline.
const savedKey = 'dino-ride:voice:v1'

async function readBank(hex) {
  try {
    if (!/^[a-f0-9]{32}$/.test(hex)) return
    const bytes = Uint8Array.from(hex.match(/../g), (pair) => parseInt(pair, 16))
    const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['decrypt'])
    const response = await fetch(clip)
    if (!response.ok) return
    const sealed = new Uint8Array(await response.arrayBuffer())
    return await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: sealed.subarray(0, 12) },
      key,
      sealed.subarray(12),
    )
  } catch {
    // A missing asset or an invalid key should leave device speech available.
    return
  }
}

function remember(key) {
  try {
    localStorage.setItem(savedKey, key)
    return true
  } catch {
    return false
  }
}

export async function loadVoice() {
  const key = familyKey(location.href, location.href)
  if (key) {
    const bank = await readBank(key)
    if (bank) {
      remember(key)
      return bank
    }
  }
  try {
    const saved = localStorage.getItem(savedKey)
    if (saved && saved !== key) return readBank(saved)
  } catch {
    // The family link also works when persistent storage is unavailable.
  }
}

// A shortcut saved before family installs were supported can have its own
// empty storage. Allow a parent to reconnect it from inside that shortcut.
export async function setupFamilyVoice(hasVoice) {
  const restore = document.getElementById('restore-voice')
  if (await hasVoice) {
    document.getElementById('voice-ready').hidden = false
    return
  }
  const dialog = document.getElementById('voice-setup')
  const input = document.getElementById('family-link')
  const save = document.getElementById('save-voice')
  const error = document.getElementById('voice-error')
  let request = 0
  restore.hidden = false
  restore.onclick = () => dialog.showModal()
  document.getElementById('cancel-voice').onclick = () => dialog.close()
  dialog.onclose = () => {
    request++
    save.disabled = false
    input.value = ''
    error.textContent = ''
  }
  document.getElementById('voice-form').onsubmit = async (event) => {
    event.preventDefault()
    const key = familyKey(input.value, location.href)
    input.value = ''
    if (!key) {
      error.textContent = 'Copy the full private link, including the part after #.'
      return
    }
    save.disabled = true
    error.textContent = ''
    const pending = ++request
    const bank = await readBank(key)
    if (!dialog.open || pending !== request) return
    save.disabled = false
    if (!bank) {
      error.textContent = 'Couldn’t open the recordings. Check the link and try again online.'
      return
    }
    if (!remember(key)) {
      error.textContent = 'This browser can’t save the voice. Open the private link to play.'
      return
    }
    dialog.close()
    history.replaceState(null, '', '#voice=' + key)
    location.reload()
  }
}
