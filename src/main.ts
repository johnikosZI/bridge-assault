import './styles.css';
import { sound } from './game/audio';
import { BridgeGameEngine, type FxKind } from './game/engine';
import { STAGES } from './game/levels';
import {
  getBulletDamage,
  getFireRate,
  getStartingSquad,
  getUpgradeCost,
  loadSave,
  resetSave,
  writeSave,
} from './game/storage';
import { BIOME_THEMES } from './game/textures';
import type { BuffKind, HudSnapshot } from './game/types';

const canvasHost = document.getElementById('canvas-host')!;
const popupLayer = document.getElementById('popup-layer')!;

const hudTop = document.getElementById('hud-top')!;
const hudGold = document.getElementById('hud-gold')!;
const hudStageLabel = document.getElementById('hud-stage-label')!;
const hudSquadInline = document.getElementById('hud-squad-inline')!;
const hudProgressFill = document.getElementById('hud-progress-fill')!;
const bossBar = document.getElementById('boss-bar')!;
const bossName = document.getElementById('boss-name')!;
const bossHpText = document.getElementById('boss-hp-text')!;
const bossFill = document.getElementById('boss-fill')!;
const buffRow = document.getElementById('buff-row')!;
const eventBanner = document.getElementById('event-banner')!;
const dragHint = document.getElementById('drag-hint')!;
const feverVignette = document.getElementById('fever-vignette')!;
const screenFlash = document.getElementById('screen-flash')!;
const comboHud = document.getElementById('combo-hud')!;
const comboMult = document.getElementById('combo-mult')!;
const comboLabel = document.getElementById('combo-label')!;
const comboFill = document.getElementById('combo-fill')!;
const btnUltimate = document.getElementById('btn-ultimate') as HTMLButtonElement;
const ultIcon = document.getElementById('ult-icon')!;
const ultLabel = document.getElementById('ult-label')!;
const ultName = document.getElementById('ult-name')!;

const overlayTitle = document.getElementById('overlay-title')!;
const overlayPause = document.getElementById('overlay-pause')!;
const overlayVictory = document.getElementById('overlay-victory')!;
const overlayDefeat = document.getElementById('overlay-defeat')!;
const overlayReset = document.getElementById('overlay-reset')!;

const titleGold = document.getElementById('title-gold')!;
const stageSelector = document.getElementById('stage-selector')!;
const armoryGrid = document.getElementById('armory-grid')!;
const btnPlay = document.getElementById('btn-play')!;
const btnPlaySub = document.getElementById('btn-play-sub')!;
const btnMute = document.getElementById('btn-mute')!;
const btnTitleMute = document.getElementById('btn-title-mute')!;
const btnNewGame = document.getElementById('btn-new-game')!;
const btnConfirmReset = document.getElementById('btn-confirm-reset')!;
const btnCancelReset = document.getElementById('btn-cancel-reset')!;
const btnPause = document.getElementById('btn-pause')!;

const btnResume = document.getElementById('btn-resume')!;
const btnRestartPause = document.getElementById('btn-restart-pause')!;
const btnQuitPause = document.getElementById('btn-quit-pause')!;

const vicSquad = document.getElementById('vic-squad')!;
const vicKills = document.getElementById('vic-kills')!;
const vicCoins = document.getElementById('vic-coins')!;
const btnNextStage = document.getElementById('btn-next-stage')!;
const btnVictoryCamp = document.getElementById('btn-victory-camp')!;

const defProgress = document.getElementById('def-progress')!;
const defKills = document.getElementById('def-kills')!;
const defCoins = document.getElementById('def-coins')!;
const btnRetry = document.getElementById('btn-retry')!;
const btnDefeatCamp = document.getElementById('btn-defeat-camp')!;

const save = loadSave();
sound.setMuted(save.muted);

// ---------------------------------------------------------------------------
// Mobile audio unlock
// ---------------------------------------------------------------------------
// iOS Safari & Android Chrome only start WebAudio from inside a real user gesture. Binding the unlock to
// every gesture type in the CAPTURE phase guarantees it runs on the very first tap anywhere on screen —
// DEPLOY SQUAD, an armory card, or a drag on the canvas — even if a child handler stops propagation.
// The listeners stay attached because iOS can re-suspend ('interrupted') the context after a phone
// call, lock screen or tab switch; sound.unlock() is cheap and idempotent.
const unlockAudio = (): void => {
  sound.unlock();
};
const gestureOptions: AddEventListenerOptions = { capture: true, passive: true };
for (const type of ['touchstart', 'touchend', 'pointerdown', 'click'] as const) {
  window.addEventListener(type, unlockAudio, gestureOptions);
  document.addEventListener(type, unlockAudio, gestureOptions);
}
window.addEventListener('keydown', unlockAudio, { capture: true });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') sound.unlock();
});

let hintTimeout = 0;
let lastSnap: HudSnapshot | null = null;
let lastBuffSignature = '';
const slottedPopups = new Map<string, { el: HTMLDivElement; timer: number }>();

const BUFF_ICONS: Record<BuffKind, string> = {
  helicopter: '🚁',
  tank: '🛡️',
  minigun: '🔥',
  spread: '💥',
  laser: '🔆',
  airstrike: '✈️',
  sniper: '🎯',
  drone: '🛸',
  tesla: '⚡',
  mech: '🤖',
  titan: '🦾',
};

let lastUltSignature = '';
let lastComboSignature = '';

/** One-shot screen flash for nukes, Titanfall, ion strikes, jackpots and the boss finisher. */
function playFx(fx: FxKind): void {
  screenFlash.className = 'screen-flash';
  // Restart the CSS animation even when the same flash fires twice in a row
  void screenFlash.offsetWidth;
  screenFlash.classList.add(fx, 'go');
}

function renderCrazyHud(snap: HudSnapshot): void {
  const live = snap.phase === 'playing';

  // OVERDRIVE button: a passive meter while charging (touches fall through to steering),
  // a pulsing thumb button the moment it is full
  const pct = Math.round(snap.overdrive * 100);
  const ready = live && snap.ultimateReady;
  const ultSignature = `${live}|${ready}|${snap.ultimateActive}|${snap.ultimateKind}|${pct}`;
  if (ultSignature !== lastUltSignature) {
    lastUltSignature = ultSignature;
    btnUltimate.classList.toggle('hidden', !live);
    btnUltimate.classList.toggle('ready', ready);
    btnUltimate.classList.toggle('active', snap.ultimateActive);
    btnUltimate.disabled = !ready;
    btnUltimate.style.setProperty('--p', `${pct}%`);
    const mech = snap.ultimateKind === 'mech';
    ultIcon.textContent = ready ? (mech ? '🤖' : '🛰️') : '⚡';
    ultLabel.textContent = ready ? 'TAP!' : snap.ultimateActive ? 'LIVE' : `${pct}%`;
    ultName.textContent = ready ? (mech ? 'TITANFALL' : 'ION CANNON') : 'OVERDRIVE';
  }

  // Combo / FEVER
  const showCombo = live && (snap.fever || snap.combo >= 5);
  const comboSignature = `${showCombo}|${snap.fever}|${snap.comboMult}|${snap.combo}`;
  if (comboSignature !== lastComboSignature) {
    lastComboSignature = comboSignature;
    comboHud.classList.toggle('hidden', !showCombo);
    comboHud.classList.toggle('fever', snap.fever);
    comboHud.classList.toggle('hot', snap.comboMult >= 2);
    comboMult.textContent = `×${snap.comboMult}`;
    comboLabel.textContent = snap.fever ? `FEVER MODE! · ${snap.combo}` : `COMBO ${snap.combo}`;
  }
  if (showCombo) comboFill.style.width = `${Math.round(snap.comboRatio * 100)}%`;

  const fever = live && snap.fever;
  feverVignette.classList.toggle('hidden', !fever);
}

function spawnPopup(text: string, color: string, sx: number, sy: number, slotKey?: string): void {
  if (slotKey) {
    const existing = slottedPopups.get(slotKey);
    if (existing) {
      window.clearTimeout(existing.timer);
      existing.el.remove();
      slottedPopups.delete(slotKey);
    }
  }

  const el = document.createElement('div');
  el.className = 'float-popup';
  el.textContent = text;
  el.style.color = color;
  el.style.left = `${sx}px`;
  el.style.top = `${sy}px`;
  popupLayer.appendChild(el);

  const timer = window.setTimeout(() => {
    el.remove();
    if (slotKey && slottedPopups.get(slotKey)?.el === el) {
      slottedPopups.delete(slotKey);
    }
  }, 760);

  if (slotKey) {
    slottedPopups.set(slotKey, { el, timer });
  }
}

function updateMuteIcons(): void {
  const icon = save.muted ? '🔇' : '🔊';
  btnMute.textContent = icon;
  btnTitleMute.textContent = icon;
}

function toggleMute(): void {
  sound.unlock();
  save.muted = !save.muted;
  sound.setMuted(save.muted);
  writeSave(save);
  updateMuteIcons();
}

function selectStage(stageId: number): void {
  sound.unlock();
  save.selectedStage = stageId;
  writeSave(save);
  engine.loadStage(stageId, false);
  renderTitleControls();
}

function formatCost(n: number): string {
  if (n >= 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K G`;
  return `${n.toLocaleString()} G`;
}

function renderTitleControls(): void {
  titleGold.textContent = save.gold.toLocaleString();
  updateMuteIcons();

  // Stage selector: row 1 = Stages 1-5 (2 lanes), row 2 = Stages 6-10 (3 lanes), tall Endless tile on the right
  stageSelector.innerHTML = '';
  for (const s of STAGES) {
    const locked = s.id > save.unlockedStage;
    const theme = BIOME_THEMES[s.biome];
    const btn = document.createElement('button');
    btn.className = `stage-btn lanes-${s.laneCount}${save.selectedStage === s.id ? ' active' : ''}${locked ? ' locked' : ''}`;
    btn.style.setProperty('--biome', theme.accentCss);
    btn.disabled = locked;
    btn.title = `${s.name} · ${theme.label} · ${s.laneCount} lanes`;
    btn.setAttribute('aria-label', `Stage ${s.id}: ${s.name}, ${s.laneCount} lanes${locked ? ', locked' : ''}`);
    btn.innerHTML = `
      <span class="stage-num">${locked ? '🔒' : s.id}</span>
      <span class="stage-meta"><i class="biome-dot"></i><b class="lane-badge">${s.laneCount}L</b></span>
    `;
    btn.addEventListener('click', () => {
      if (locked) return;
      selectStage(s.id);
    });
    stageSelector.appendChild(btn);
  }

  const endlessBtn = document.createElement('button');
  endlessBtn.className = `stage-btn endless${save.selectedStage === 99 ? ' active' : ''}`;
  endlessBtn.title = 'Endless Bridge';
  endlessBtn.setAttribute('aria-label', 'Endless mode');
  endlessBtn.innerHTML = `
    <span class="stage-num">∞</span>
    <span class="stage-meta"><b class="lane-badge">ENDLESS</b></span>
  `;
  endlessBtn.addEventListener('click', () => selectStage(99));
  stageSelector.appendChild(endlessBtn);

  const chosen = STAGES.find((s) => s.id === save.selectedStage);
  btnPlaySub.textContent = chosen
    ? `Stage ${chosen.id} · ${chosen.name} · ${chosen.laneCount} Lanes`
    : `Endless Bridge · Best ${save.bestEndlessDistance}m`;

  // Armory upgrades (paced so ~1,100 G from a full Stage 1 run buys ~2–3 meaningful upgrades)
  const upgrades = [
    {
      key: 'squadLevel' as const,
      title: 'SQUAD',
      value: `${getStartingSquad(save)}`,
      level: save.squadLevel,
      cost: getUpgradeCost(save.squadLevel, 300),
    },
    {
      key: 'damageLevel' as const,
      title: 'DAMAGE',
      value: `${Math.round(getBulletDamage(save) * 10)}`,
      level: save.damageLevel,
      cost: getUpgradeCost(save.damageLevel, 350),
    },
    {
      key: 'fireRateLevel' as const,
      title: 'FIRE RATE',
      value: `${getFireRate(save).toFixed(1)}/s`,
      level: save.fireRateLevel,
      cost: getUpgradeCost(save.fireRateLevel, 400),
    },
  ];

  armoryGrid.innerHTML = '';
  for (const u of upgrades) {
    const canBuy = save.gold >= u.cost;
    const btn = document.createElement('button');
    btn.className = `upgrade-card${canBuy ? ' affordable' : ''}`;
    btn.disabled = !canBuy;
    btn.innerHTML = `
      <span class="upg-title">${u.title}</span>
      <span class="upg-val">${u.value}</span>
      <span class="upg-lvl">LV.${u.level}</span>
      <span class="upg-cost">${formatCost(u.cost)}</span>
    `;
    btn.addEventListener('click', () => {
      if (save.gold < u.cost) return;
      sound.unlock();
      save.gold -= u.cost;
      save[u.key] += 1;
      writeSave(save);
      sound.playPowerup();
      engine.setSave(save);
      renderTitleControls();
    });
    armoryGrid.appendChild(btn);
  }
}

function handleHud(snap: HudSnapshot): void {
  const wasTitle = lastSnap?.phase === 'title';
  lastSnap = snap;
  const isPlaying = snap.phase === 'playing';
  const isTitle = snap.phase === 'title';

  hudTop.classList.toggle('hidden', isTitle);
  overlayTitle.classList.toggle('hidden', !isTitle);
  overlayPause.classList.toggle('hidden', snap.phase !== 'paused');
  overlayVictory.classList.toggle('hidden', snap.phase !== 'victory');
  overlayDefeat.classList.toggle('hidden', snap.phase !== 'defeat');

  renderCrazyHud(snap);

  if (isTitle) {
    // Rebuild the title controls when entering the title screen (not on every idle HUD tick)
    if (!wasTitle) renderTitleControls();
    return;
  }

  // Prevent double-counting gold: on victory/defeat, snap.gold already includes snap.runCoins!
  const displayedGold =
    snap.phase === 'victory' || snap.phase === 'defeat' ? snap.gold : snap.gold + snap.runCoins;
  hudGold.textContent = String(displayedGold);

  if (snap.isEndless) {
    const distToBest = snap.bestEndlessDistance - snap.distanceMeters;
    const bestLabel =
      snap.distanceMeters > 0 && distToBest <= 0
        ? `NEW BEST ${snap.distanceMeters}m`
        : `BEST ${snap.bestEndlessDistance}m`;
    hudStageLabel.textContent = `WAVE ${snap.endlessWave} · ${snap.distanceMeters}m`;
    hudSquadInline.textContent = bestLabel;
  } else {
    hudStageLabel.textContent = `${snap.stageId} · ${snap.stageName.toUpperCase()}`;
    hudSquadInline.textContent = `${snap.squadCount} TROOPS`;
  }
  hudProgressFill.style.width = `${Math.round(snap.progress * 100)}%`;
  hudTop.style.setProperty('--biome', BIOME_THEMES[snap.biome].accentCss);

  btnQuitPause.textContent = snap.isEndless ? 'END RUN & SAVE RECORD' : 'BACK TO CAMP';

  if (snap.bossHpRatio !== null && snap.bossHpValue !== null) {
    bossBar.classList.remove('hidden', 'shielded', 'vulnerable');
    if (snap.bossState === 'shielded') {
      bossBar.classList.add('shielded');
      bossName.textContent = `${snap.bossName ?? 'BOSS'} · SHIELDED`;
    } else if (snap.bossState === 'vulnerable') {
      bossBar.classList.add('vulnerable');
      bossName.textContent = `${snap.bossName ?? 'BOSS'} · EXPOSED 1.5×`;
    } else {
      bossName.textContent = snap.bossName ?? 'BOSS';
    }
    bossHpText.textContent = String(snap.bossHpValue);
    bossFill.style.width = `${Math.round(snap.bossHpRatio * 100)}%`;
  } else {
    bossBar.classList.add('hidden');
  }

  // Active super-weapon pills (rebuilt only when their text actually changes)
  const buffTexts = snap.buffs.map((b) => {
    const timeText = b.remaining > 0 ? ` ${Math.ceil(b.remaining)}s` : '';
    return `${BUFF_ICONS[b.kind]} ${b.label}${timeText}`;
  });
  const signature = buffTexts.join('|');
  if (signature !== lastBuffSignature) {
    lastBuffSignature = signature;
    buffRow.innerHTML = '';
    for (const text of buffTexts) {
      const pill = document.createElement('div');
      pill.className = 'buff-pill';
      pill.textContent = text;
      buffRow.appendChild(pill);
    }
  }

  if (snap.bannerText && isPlaying) {
    eventBanner.textContent = snap.bannerText;
    eventBanner.classList.remove('hidden');
  } else {
    eventBanner.classList.add('hidden');
  }

  if (snap.phase === 'victory') {
    vicSquad.textContent = String(snap.squadCount);
    vicKills.textContent = String(snap.kills);
    vicCoins.textContent = `+${snap.runCoins}`;
    btnNextStage.textContent = snap.isEndless
      ? 'PLAY ENDLESS AGAIN'
      : snap.stageId < STAGES.length
        ? `PLAY STAGE ${snap.stageId + 1}`
        : 'PLAY ENDLESS MODE';
  }

  if (snap.phase === 'defeat') {
    defProgress.textContent = snap.isEndless
      ? `${snap.distanceMeters}m`
      : `${Math.round(snap.progress * 100)}%`;
    defKills.textContent = String(snap.kills);
    defCoins.textContent = `+${snap.runCoins}`;
  }
}

const engine = new BridgeGameEngine(canvasHost, save, handleHud, spawnPopup, playFx);
renderTitleControls();

// ULTIMATE: fires on pointerdown so it is instant under a thumb, and never starts a steering drag
btnUltimate.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  sound.unlock();
  engine.triggerUltimate();
});
btnUltimate.addEventListener('click', (e) => {
  // Keyboard / assistive activation (pointer taps were already handled on pointerdown)
  if (e.detail === 0) engine.triggerUltimate();
});

function showDragHintBriefly(): void {
  dragHint.classList.remove('hidden');
  window.clearTimeout(hintTimeout);
  hintTimeout = window.setTimeout(() => {
    dragHint.classList.add('hidden');
  }, 2600);
}

btnPlay.addEventListener('click', () => {
  sound.unlock();
  engine.startGame(save.selectedStage);
  showDragHintBriefly();
});

btnMute.addEventListener('click', toggleMute);
btnTitleMute.addEventListener('click', toggleMute);

btnNewGame.addEventListener('click', () => {
  sound.unlock();
  overlayReset.classList.remove('hidden');
});

btnCancelReset.addEventListener('click', () => {
  overlayReset.classList.add('hidden');
});

btnConfirmReset.addEventListener('click', () => {
  sound.unlock();
  const fresh = resetSave(save.muted);
  Object.assign(save, fresh);
  overlayReset.classList.add('hidden');
  engine.setSave(save);
  engine.loadStage(1, false);
  renderTitleControls();
});

btnPause.addEventListener('click', () => {
  engine.setPaused(true);
});

btnResume.addEventListener('click', () => {
  engine.setPaused(false);
});

btnRestartPause.addEventListener('click', () => {
  engine.startGame(save.selectedStage);
  showDragHintBriefly();
});

btnQuitPause.addEventListener('click', () => {
  if (lastSnap?.isEndless) {
    engine.retireEndlessRun();
  } else {
    engine.returnToTitle();
  }
});

btnNextStage.addEventListener('click', () => {
  const nextId =
    lastSnap && !lastSnap.isEndless && lastSnap.stageId < STAGES.length
      ? lastSnap.stageId + 1
      : 99;
  save.selectedStage = nextId;
  writeSave(save);
  engine.startGame(nextId);
  showDragHintBriefly();
});

btnVictoryCamp.addEventListener('click', () => {
  engine.returnToTitle();
});

btnRetry.addEventListener('click', () => {
  engine.startGame(save.selectedStage);
  showDragHintBriefly();
});

btnDefeatCamp.addEventListener('click', () => {
  engine.returnToTitle();
});
