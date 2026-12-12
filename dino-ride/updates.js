import { checkPublishedBuild } from '../src/ui/gameUpdates.ts'

const build = import.meta.env.VITE_GAME_BUILD || 'local'

export function gameUpdates(atHome) {
  const button = document.getElementById('update')
  const status = document.getElementById('update-status')
  const latest = document.getElementById('latest')
  document.getElementById('build').textContent = build
  const workers = import.meta.env.PROD && navigator.serviceWorker
  let reloadPending = false
  let hideTimer
  let checking

  // An update in another tab must not restart a ride, even when paused.
  function onHome() {
    if (!reloadPending || !atHome() || document.hidden) return
    reloadPending = false
    location.reload()
  }

  function reloadAtHome() {
    reloadPending = true
    onHome()
  }

  function askBuild() {
    workers.controller?.postMessage('DINO_RIDE_BUILD')
  }

  async function refresh() {
    const registration = await workers.register('./sw.js', { scope: './', updateViaCache: 'none' })
    askBuild()
    if (!registration.installing) await registration.update()
  }

  function check() {
    onHome()
    if (!workers || document.hidden || !navigator.onLine) return
    checking ??= refresh().finally(() => {
      checking = null
    })
    return checking
  }

  if (workers) {
    // Compare the active worker to this page. First installation and a parent
    // Bridge Assault worker claiming this tab must never cause a reload loop.
    workers.addEventListener('controllerchange', askBuild)
    workers.addEventListener('message', (event) => {
      if (event.source !== workers.controller || !(Number(event.data?.dinoBuild) > Number(build))) return
      reloadAtHome()
    })
    const automatic = () => check()?.catch(() => {})
    document.addEventListener('visibilitychange', automatic)
    window.addEventListener('online', automatic)
    window.addEventListener('pageshow', automatic)
    window.setInterval(automatic, 15 * 60_000)
    automatic()
  }

  button.onclick = async () => {
    clearTimeout(hideTimer)
    button.disabled = true
    status.hidden = false
    try {
      const [newer] = await Promise.all([checkPublishedBuild(build, latest), check()])
      if (newer && !workers) reloadAtHome()
    } catch {
      latest.textContent = navigator.onLine ? ' · Tap to retry' : ' · Offline'
    } finally {
      button.disabled = false
      hideTimer = setTimeout(() => {
        status.hidden = true
      }, 9000)
    }
  }
  return { onHome, reloadAtHome }
}
