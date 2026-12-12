// As in Firehouse, request a media session during the tap that starts audio.
// iPads in desktop mode report themselves as touch-capable Macs.
export function mobilePlayback(quiet, device = navigator) {
  const appleTouch =
    /iPhone|iPad|iPod/.test(device.userAgent) || (device.platform === 'MacIntel' && device.maxTouchPoints > 1)
  let player
  function start() {
    if (!appleTouch) return
    try {
      const session = device.audioSession
      if (session) {
        if (session.type !== 'playback') session.type = 'playback'
        if (session.type === 'playback') return
      }
    } catch {
      // Older WebKit can expose a read-only audio session.
    }
    try {
      if (!player) {
        player = new Audio(quiet)
        player.loop = true
        player.setAttribute('playsinline', '')
      }
      if (player.paused) player.play().catch(() => {})
    } catch {
      // A denied media element must not prevent Web Audio from starting.
    }
  }
  return { start, stop: () => player?.pause() }
}
