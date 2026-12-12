// A sticker book can open over either the map or a sticker game. Some
// mobile readers expose both modal layers unless the lower one is inert.
export function isolateDialogs() {
  const main = document.querySelector('main')
  const dialogs = [...document.querySelectorAll('dialog')]
  let stack = []
  const sync = (changes) => {
    const before = stack.at(-1)
    stack = stack.filter((d) => d.open)
    for (const { target } of changes) {
      if (target.open && !stack.includes(target)) stack.push(target)
    }
    const top = stack.at(-1)
    for (const el of [main, ...dialogs]) {
      const covered = !!top && el !== top && (el === main || el.open)
      el.inert = covered
      if (covered) el.setAttribute('aria-hidden', 'true')
      else el.removeAttribute('aria-hidden')
    }
    if (before && !before.open) {
      const returnTo =
        before.id === 'scrapbook' ? { rides: 'open-book', playground: 'see-stickers' }[top?.id] : null
      const opener =
        returnTo ||
        (!top &&
          document.activeElement === document.body &&
          {
            closet: 'dress-up',
            nursery: 'nest',
            playground: 'present',
            scrapbook: 'prize-book',
            rides: 'map',
            'voice-setup': 'update',
          }[before.id])
      if (opener) document.getElementById(opener)?.focus({ preventScroll: true })
    }
  }
  const observer = new MutationObserver(sync)
  for (const el of dialogs) {
    el.setAttribute('aria-modal', 'true')
    observer.observe(el, { attributes: true, attributeFilter: ['open'] })
  }
  sync(dialogs.map((target) => ({ target })))
}
