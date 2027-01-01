/** True on a computer with a mouse or trackpad. Phones, tablets and the headless tests are false. */
export const HAS_MOUSE = typeof window.matchMedia === 'function'
  && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/** The game's text is written for touch. These are the phrases that read differently with a mouse. */
const MOUSE_WORDS: [RegExp, string][] = [
  [/DRAG TO STEER/, 'MOVE THE MOUSE TO STEER'],
  [/Drag to steer/, 'Move the mouse to steer'],
  [/^Slide into/, 'Use the mouse, or A and D. Slide into'],
  [/Tap either icon/, 'Click either icon'],
  [/Tap the glowing button at the bottom right/, 'Press Space or click the bridge'],
  [/tap the ultimate button/, 'press Space or click the bridge'],
  [/TAP FOR/, 'PRESS SPACE FOR'],
];

export function forMouse(text: string): string {
  return HAS_MOUSE ? MOUSE_WORDS.reduce((out, [touch, mouse]) => out.replace(touch, mouse), text) : text;
}

export interface MenuKeys {
  /** What the player is looking at. */
  phase(): string | undefined;
  pause(paused: boolean): void;
  mute(): void;
}

const shown = (id: string): HTMLButtonElement | null => {
  const button = document.getElementById(id) as HTMLButtonElement | null;
  return button && !button.disabled && button.checkVisibility() ? button : null;
};

/** Close or back buttons of the in-page panels, front-most first. Native dialogs already close with Escape. */
const BACK = ['btn-close-slots', 'btn-cancel-reset', 'btn-close-install', 'btn-close-settings'];
/** What Enter does on each screen without a focused button. */
const ENTER: Record<string, string> = { title: 'btn-play', victory: 'btn-next-stage', defeat: 'btn-retry' };

/** Menu shortcuts. Steering, Overdrive and perk picks are the engine's own keys. */
export function bindMenuKeys(game: MenuKeys): void {
  // A clicked button keeps the focus, so the next Enter or Space would press it again. Keyboard focus stays.
  window.addEventListener('click', event => {
    const button = (event.target as Element).closest('button');
    if (HAS_MOUSE && event.detail > 0 && button === document.activeElement) button?.blur();
  });
  window.addEventListener('keydown', event => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const target = event.target as Element;
    if (target.matches('input:not([type=checkbox]), textarea')) return;
    const key = event.key.toLowerCase();
    const phase = game.phase();
    if (key === 'm') return game.mute();

    const dialog = document.querySelector('dialog[open]');
    if (key === 'p' && phase === 'paused' && dialog?.id === 'overlay-pause' && !document.querySelector('dialog[open]:not(#overlay-pause)')) {
      return game.pause(false);
    }
    if (dialog) return;

    if ((key === 'p' || key === 'escape') && phase === 'playing') {
      // Escape would otherwise go on to close the pause menu it has just opened
      event.preventDefault();
      return game.pause(true);
    }
    const back = BACK.map(shown).find(Boolean);
    if (key === 'escape') {
      (back ?? (phase === 'title' && !shown('btn-play') ? shown('nav-play') : null))?.click();
      return;
    }
    if (back) return;
    if (key === 'enter' && phase && !target.closest('button, a, summary')) shown(ENTER[phase] ?? '')?.click();
    else if (phase === 'title' && key === 'arrowleft') shown('btn-stage-prev')?.click();
    else if (phase === 'title' && key === 'arrowright') shown('btn-stage-next')?.click();
  });
}
