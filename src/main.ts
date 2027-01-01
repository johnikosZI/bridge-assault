import { createGraveLantern } from './ui/graveLantern';
import { veteranGuard } from './game/campaign';
import { renderKeepResult, type KeepRecord } from './ui/keepResult';
import { LINKED_GATE_TRIAL, RAIDERS } from './game/linkedGates';
import { endlessDay, type EndlessMode } from './game/endless';
import { CROSSINGS, CROSSING_BORDER, beyondCrossing, canCross, nextAfterBoss, crossingAfter, crossingById } from './game/crossings';
import { createSupplyOrder } from './ui/supplyOrder';
import { createAppearance } from './ui/appearance';
import { equippedLoadout } from './game/gear';
import { telemetry } from './game/telemetry';
import { nextUpgrade } from './game/defeatReport';
import { createLeaderboard } from './ui/leaderboard';
import { createGhostRaces } from './ui/ghostRaces';
import { ghostBook } from './game/ghosts';
import { TRAILS, trailImage } from './game/trails';
import { uniformPortrait } from './ui/uniformPortrait';
import { UNIFORMS, worldStars } from './game/uniforms';
import {
  HOLIDAY_NAME, HOLIDAY_STAGE_IDS, holidayEntryStage, holidaySeason, holidayStage, holidayStarTotal, isHoliday, nextHolidayStage, squadLevelOf,
} from './game/holiday';
import { checkPublishedBuild, registerGameUpdates } from './ui/gameUpdates';
import './styles.css';
import './ui/shell.css';
import './ui/wide.css';
import { bindMenuKeys, forMouse, HAS_MOUSE } from './ui/pc';
import approach from './ui/approach.svg?raw';
import holidayScene from './ui/holidayScene.svg?raw';
import { detailTexturesReady } from './game/textures';
import { preloadModels } from './game/characterModels';
// v2: gate and HP-bar textures are drawn on canvases with Inter, so fetch it before the first stage.
void document.fonts?.load('900 32px Inter').catch(() => {});
void document.fonts?.load('32px "Russo One"').catch(() => {});
// Game canvases use pointer events. Keep native tap and scroll behavior on menu controls.
document.getElementById('game-shell')!.addEventListener('touchstart', event => {
  if (event.target instanceof HTMLCanvasElement) event.preventDefault();
}, { passive: false });
const gameUpdates = import.meta.env.PROD && 'serviceWorker' in navigator
  ? new Promise<void>(resolve => window.addEventListener('load', () => resolve(), { once: true }))
    .then(() => registerGameUpdates(
      document.querySelector<HTMLButtonElement>('#btn-update')!,
      document.querySelector<HTMLButtonElement>('#btn-settings-update')!,
      () => lastSnap?.phase === 'title',
    ))
    .catch(error => console.warn('Offline installation failed', error))
  : undefined;
import { MASTERIES, CONTRACTS, clearedStage, openContract, hasAmmo } from './game/mastery';
import { sound } from './game/audio';
import { BridgeGameEngine, type FxKind } from './game/engine';
import { mobHealth, STAGES, STAGES_PER_WORLD, TUTORIAL_STAGE_ID, WORLDS } from './game/levels';
import {
  getUnlockedWeapons,
  getWeaponLevel,
  getWeaponUpgradeCost,
  getWeaponUpgradeSummary,
  isWeaponUnlocked,
  WEAPON_CATALOG,
} from './game/marketplace';
import {
  COMMANDER_CATALOG,
  getCommanderLevel,
  getCommanderUpgradeCost, commanderAtStage,
  getNextUnclaimedChest,
  getTotalStars,
  perkCardText,
  STAR_SQUAD_TARGET,
} from './game/progression';
import {
  getBulletDamage,
  getFireRate,
  TUTORIAL_GRADUATION_BONUS,
  getStartingSquad,
  getUpgradeCost,
  loadSave,
  resetSave,
  activeSlot,
  slotSummaries,
  switchSlot,
  type SaveSlot,
  updateWallet,
  watchSave,
  writeSave,
} from './game/storage';
import { BIOME_THEMES } from './game/textures';
import type { CommanderId, HudSnapshot, PerkChoice, SaveData, UltimateKind } from './game/types';
import { renderReach } from './ui/reachBar';
import { createUpgradeBar, perkIcons, upgradeIcons } from './ui/upgradeBar';
import { createWiki } from './ui/wiki';
import { marketSymbols, SVG, symbol } from './ui/icons';
import {
  buildInstallGuideMarkup,
  dismissInstallChip,
  shouldShowInstallChip,
  triggerInstallOrShowGuide,
} from './ui/installGuide';

const canvasHost = document.getElementById('canvas-host')!;
const popupLayer = document.getElementById('popup-layer')!;

const holidayPromo = document.getElementById('holiday-promo')!;
const worldHoliday = document.getElementById('world-holiday')!;
const hudTop = document.getElementById('hud-top')!;
const hudGold = document.getElementById('hud-gold')!;
const hudMission = document.getElementById('hud-mission')!;
const hudStageLabel = document.getElementById('hud-stage-label')!;
const hudSquadInline = document.getElementById('hud-squad-inline')!;
const hudProgressFill = document.getElementById('hud-progress-fill')!;
const bossBar = document.getElementById('boss-bar')!;
const bossName = document.getElementById('boss-name')!;
const bossHpText = document.getElementById('boss-hp-text')!;
const bossFill = document.getElementById('boss-fill')!;
const greedChip = document.getElementById('greed-chip')!;
const greedTimes = document.getElementById('greed-times')!;
const greedPrize = document.getElementById('greed-prize')!;
const eventBanner = document.getElementById('event-banner')!;
const dragHint = document.getElementById('drag-hint')!;
const feverVignette = document.getElementById('fever-vignette')!;
const screenFlash = document.getElementById('screen-flash')!;
const comboHud = document.getElementById('combo-hud')!;
const renderGraveLantern = createGraveLantern(comboHud.parentElement!);
const comboMult = document.getElementById('combo-mult')!;
const comboLabel = document.getElementById('combo-label')!;
const comboFill = document.getElementById('combo-fill')!;
const btnUltimate = document.getElementById('btn-ultimate') as HTMLButtonElement;
const ultIcon = document.getElementById('ult-icon')!;
const ultLabel = document.getElementById('ult-label')!;
const ultName = document.getElementById('ult-name')!;
const coachCard = document.getElementById('coach-card')!;
const coachStep = document.getElementById('coach-step')!;
const coachTitle = document.getElementById('coach-title')!;
const coachText = document.getElementById('coach-text')!;

// Home & Modals
const overlayTitle = document.getElementById('overlay-title')!;
const overlaySettings = document.getElementById('overlay-settings')!;
const overlayInstall = document.getElementById('overlay-install')!;
const overlayPause = document.querySelector<HTMLDialogElement>('#overlay-pause')!;
const overlayPerkDraft = document.getElementById('overlay-perk-draft')!;
const btnReroll = document.querySelector<HTMLButtonElement>('#btn-reroll')!;
const rerollBalance = document.getElementById('reroll-balance')!;
const perkCardsEl = document.getElementById('perk-cards')!;
const overlayVictory = document.getElementById('overlay-victory')!;
const overlayDefeat = document.getElementById('overlay-defeat')!;
const overlayReset = document.getElementById('overlay-reset')!;

const titleGold = document.getElementById('title-gold')!;
const homeWorldPill = document.getElementById('home-world-pill')!;
const tabPlay = document.getElementById('tab-play')!;
const tabMarket = document.getElementById('tab-market')!;
const tabWorlds = document.getElementById('tab-worlds')!;

const installChip = document.getElementById('install-chip')!;
const btnInstallOpen = document.getElementById('btn-install-open')!;
const btnInstallDismiss = document.getElementById('btn-install-dismiss')!;
const installGuideBody = document.getElementById('install-guide-body')!;
const btnCloseInstall = document.getElementById('btn-close-install')!;

const recruitBrief = document.getElementById('recruit-brief')!;
const squadBrief = document.getElementById('squad-brief')!;
const btnMarketPlay = document.getElementById('btn-market-play')!;
const btnVictoryMarket = document.getElementById('btn-victory-market')!;
const btnStagePrev = document.getElementById('btn-stage-prev') as HTMLButtonElement;
const btnStageNext = document.getElementById('btn-stage-next') as HTMLButtonElement;
const btnStageOpenWorlds = document.getElementById('btn-stage-open-worlds')!;
const spNum = document.getElementById('sp-num')!;
const spLanes = document.getElementById('sp-lanes')!;
const spName = document.getElementById('sp-name')!;

const btnPlay = document.getElementById('btn-play')!;
const btnEndlessQuick = document.getElementById('btn-endless-quick')!;

const commanderGrid = document.getElementById('commander-grid')!;
const armoryGrid = document.getElementById('armory-grid')!;
const weaponGrid = document.getElementById('weapon-grid')!;
const marketScroll = document.getElementById('market-scroll')!;
const mtabCommanders = document.getElementById('mtab-commanders')!;
const mtabSquad = document.getElementById('mtab-squad')!;
const mtabWeapons = document.getElementById('mtab-weapons')!;
const mpanelCommanders = document.getElementById('mpanel-commanders')!;
const mpanelSquad = document.getElementById('mpanel-squad')!;
const mpanelWeapons = document.getElementById('mpanel-weapons')!;
const marketUnlockedCount = document.getElementById('market-unlocked-count')!;

const starChestBar = document.getElementById('star-chest-bar')!;
const scbLabel = document.getElementById('scb-label')!;
const scbFill = document.getElementById('scb-fill')!;
const btnClaimChest = document.getElementById('btn-claim-chest') as HTMLButtonElement;

const worldTabs = document.getElementById('world-tabs')!;
const worldStagesGrid = document.getElementById('world-stages-grid')!;
const worldRewards = document.getElementById('world-rewards')!;
const worldCompletion = document.getElementById('world-completion')!;
worldCompletion.addEventListener('click', () => {
  worldRewards.hidden = !worldRewards.hidden;
  worldCompletion.setAttribute('aria-expanded', String(!worldRewards.hidden));
  if (!worldRewards.hidden) worldRewards.parentElement!.scrollTop = 0;
});
const worldsProgressMeta = document.getElementById('worlds-progress-meta')!;
const vicSquadLabel = document.getElementById('vic-squad-label')!;
const vicKillsLabel = document.getElementById('vic-kills-label')!;

const navPlay = document.getElementById('nav-play')!;
const navMarket = document.getElementById('nav-market')!;
const navWorlds = document.getElementById('nav-worlds')!;

const btnMute = document.getElementById('btn-mute')!;
const btnTitleMute = document.getElementById('btn-title-mute')!;
const btnPause = document.getElementById('btn-pause')!;
const btnSettings = document.getElementById('btn-settings')!;
const btnCloseSettings = document.getElementById('btn-close-settings')!;
const btnSettingsMusic = document.getElementById('btn-settings-music')!;
const btnSettingsTutorial = document.getElementById('btn-settings-tutorial')!;
const btnSettingsInstall = document.getElementById('btn-settings-install')!;
const btnNewGame = document.getElementById('btn-new-game')!;
const btnConfirmReset = document.getElementById('btn-confirm-reset')!;
const btnCancelReset = document.getElementById('btn-cancel-reset')!;

const btnResume = document.getElementById('btn-resume')!;
const btnRestartPause = document.getElementById('btn-restart-pause')!;
const btnQuitPause = document.getElementById('btn-quit-pause')!;

const vicTag = document.getElementById('vic-tag')!;
const vicTitle = document.getElementById('vic-title')!;
const vicStars = document.getElementById('vic-stars')!;
const vicNote = document.getElementById('vic-note')!;
const vicSquad = document.getElementById('vic-squad')!;
const vicKills = document.getElementById('vic-kills')!;
const vicCoins = document.getElementById('vic-coins')!;
const btnNextStage = document.getElementById('btn-next-stage')!;
const btnVictoryCamp = document.getElementById('btn-victory-camp')!;

const defProgress = document.getElementById('def-progress')!;
const defKills = document.getElementById('def-kills')!;
const defCoins = document.getElementById('def-coins')!;
const btnRetry = document.getElementById('btn-retry')!;
const btnDefeatUpgrade = document.querySelector<HTMLButtonElement>('#btn-defeat-upgrade')!;
const btnDefeatCamp = document.getElementById('btn-defeat-camp')!;

// Populate crisp inline SVG icons once
const laneBadge = (n: number) =>
  `<span class="lane-count" role="img" aria-label="${n} lanes">${symbol('M7 3 3 21M17 3l4 18M12 3v3m0 4v4m0 4v3')}${n}</span>`;
document.getElementById('world-film')!.innerHTML = symbol('M3 8h18v12H3zM3 8 2 4l18-3 1 4zM7 4l2 3m4-5 2 3M10 12l5 2-5 3z');
btnPause.innerHTML = SVG.pause;
btnSettings.innerHTML = SVG.settings;
document.getElementById('pause-icon')!.innerHTML = SVG.pause;
const pauseStatus = document.getElementById('pause-status')!;
const btnPauseMute = document.getElementById('btn-pause-mute')!;
const pauseSquad = document.getElementById('pause-squad')!;
const pauseCoins = document.getElementById('pause-coins')!;
const pauseTrack = overlayPause.querySelector<HTMLElement>('.pause-track')!;
pauseSquad.querySelector('span')!.innerHTML = SVG.squadLevel;
btnResume.querySelector('span')!.innerHTML = SVG.play;
document.querySelector('#btn-pause-wiki span')!.innerHTML = symbol('M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14');
btnRestartPause.querySelector('span')!.innerHTML = symbol('M3 4v6h6M3.7 10a8.5 8.5 0 1 1 .8 6');
document.querySelector('.campaign-scene')!.innerHTML = approach + holidayScene;
document.getElementById('edit-icon')!.innerHTML = symbol('m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4');
document.getElementById('switch-icon')!.innerHTML = symbol('M3 7h17l-4-4M21 17H4l4 4');
btnCloseSettings.innerHTML = SVG.close;
btnInstallDismiss.innerHTML = SVG.close;
btnStagePrev.innerHTML = SVG.chevronLeft;
btnStageNext.innerHTML = SVG.chevronRight;
document.getElementById('play-icon-slot')!.innerHTML = SVG.play;
document.getElementById('endless-icon-slot')!.innerHTML = SVG.infinity;
document.getElementById('classic-icon')!.innerHTML = SVG.infinity;
document.getElementById('daily-icon')!.innerHTML = symbol('M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM8 3v4m8-4v4M3 10h18m-12 5 2 2 4-4');
document.getElementById('nav-icon-play')!.innerHTML = SVG.home;
document.getElementById('nav-icon-market')!.innerHTML = SVG.market;
document.getElementById('nav-icon-worlds')!.innerHTML = SVG.worlds;
installGuideBody.innerHTML = buildInstallGuideMarkup();

const save = loadSave();
const supplyOrder = createSupplyOrder(save, renderHome);
const openWiki = createWiki(save);
const renderUpgrades = createUpgradeBar(document.getElementById('buff-row')!, (entry) => {
  if (lastSnap?.phase !== 'playing' || lastSnap.perkDraft) return;
  engine.setPaused(true);
  openWiki(lastSnap, btnResume, entry);
});
let viewedCommander: CommanderId = save.selectedCommander ?? 'vanguard';
// Clamp legacy saves nicely if selectedStage is out of range
if (!crossingById(save.selectedStage) && !isHoliday(save.selectedStage) && save.selectedStage !== 99 && (save.selectedStage < 1 || save.selectedStage > STAGES.length)) {
  save.selectedStage = Math.min(save.unlockedStage, STAGES.length);
}
sound.initialize(save);
const volumeInput = document.querySelector<HTMLInputElement>('#sfx-volume')!;
const steeringInput = document.querySelector<HTMLInputElement>('#steering-sensitivity')!;
const fpsInput = document.querySelector<HTMLInputElement>('#settings-fps')!;
const turboInput = document.querySelector<HTMLInputElement>('#settings-turbo')!;
const hapticsInput = document.querySelector<HTMLInputElement>('#settings-haptics')!;
const diagnosticsInput = document.querySelector<HTMLInputElement>('#settings-diagnostics')!;
hapticsInput.closest('label')!.hidden = typeof navigator.vibrate !== 'function';

function refreshControls(): void {
  volumeInput.value = String(Math.round((save.sfxVolume ?? 1) * 100));
  steeringInput.value = String(Math.round((save.steeringSensitivity ?? 1) * 100));
  document.querySelector<HTMLOutputElement>('#sfx-output')!.value = volumeInput.value + '%';
  document.querySelector<HTMLOutputElement>('#steering-output')!.value = steeringInput.value + '%';
  fpsInput.checked = save.showFps ?? (new URLSearchParams(location.search).get('fps') === '1');
  turboInput.checked = !!save.turboMode;
  hapticsInput.checked = !!save.haptics;
  diagnosticsInput.checked = save.shareDiagnostics !== false;
  sound.setSfxVolume(save.sfxVolume ?? 1);
}
refreshControls();
volumeInput.oninput = () => {
  save.sfxVolume = volumeInput.valueAsNumber / 100;
  refreshControls();
};
volumeInput.onchange = () => {
  writeSave(save);
  sound.playAction('equip');
};
steeringInput.oninput = () => {
  save.steeringSensitivity = steeringInput.valueAsNumber / 100;
  refreshControls();
};
steeringInput.onchange = () => writeSave(save);
fpsInput.onchange = () => {
  save.showFps = fpsInput.checked;
  writeSave(save);
};
turboInput.onchange = () => {
  save.turboMode = turboInput.checked;
  writeSave(save);
};
diagnosticsInput.onchange = () => {
  save.shareDiagnostics = diagnosticsInput.checked;
  telemetry.setEnabled(diagnosticsInput.checked);
  writeSave(save);
};
hapticsInput.onchange = () => {
  save.haptics = hapticsInput.checked;
  if (save.haptics) navigator.vibrate?.(25);
  writeSave(save);
};

type HomeTab = 'play' | 'market' | 'worlds';
type MarketSubTab = 'commanders' | 'squad' | 'weapons';
let activeTab: HomeTab = 'play';
let activeMarketTab: MarketSubTab = 'squad';
let selectedWorldId = 1;

let hintTimeout = 0;
let lastSnap: HudSnapshot | null = null;
// recordKeep replaces this entry before the victory snapshot reaches the HUD.
let previousKeep: KeepRecord | undefined;
let lastUltSignature = '';
let lastUltIcon = '';
let lastComboSignature = '';
let lastCoachSignature = '';
let lastPerkSignature = '';
/**
 * Floating combat text. Kills, gates and gold drops used to create, position (left/top) and remove a
 * DOM node each, which meant style + layout work in the middle of the busiest frames. Now a fixed pool
 * of nodes is built once and every popup is a compositor-only transform/opacity animation on one of
 * them: no node churn, no layout, no forced reflow.
 */
const POPUP_POOL_SIZE = 10;
const POPUP_MS = 750;
const POPUP_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
/** Rough glyph width and line height of the 20px label: measuring the real ones would force a layout. */
const POPUP_CHAR = 12;
const POPUP_LINE = 25;
/** Popups fade as they rise; past this age one is too faint to clash with. */
const POPUP_CLASH_MS = 420;
/** How far a popup climbs over its life, in its own heights (20% to 180%, see the keyframes). */
const POPUP_CLIMB = 1.6;

interface PopupSlot {
  el: HTMLDivElement;
  text: string;
  color: string;
  key: string | null;
  startedAt: number;
  /** Where it was anchored, and its estimated size, so later popups can keep clear of it. */
  x: number;
  y: number;
  halfWidth: number;
  height: number;
  anim: Animation | null;
  hideTimer: number;
}

const popupPool: PopupSlot[] = [];
for (let i = 0; i < POPUP_POOL_SIZE; i++) {
  const el = document.createElement('div');
  el.className = 'float-popup';
  popupLayer.appendChild(el);
  popupPool.push({ el, text: '', color: '', key: null, startedAt: -Infinity, x: 0, y: 0, halfWidth: 0, height: 0, anim: null, hideTimer: 0 });
}

const reducedMotion =
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canAnimate = typeof Element.prototype.animate === 'function';
let flashAnim: Animation | null = null;

const ULTIMATE_META: Record<UltimateKind, { icon: string; name: string }> = {
  mech: { icon: marketSymbols.vanguard, name: 'TITANFALL' },
  ion: { icon: marketSymbols.laser, name: 'ION CANNON' },
  aegis: { icon: marketSymbols.paladin, name: 'AEGIS DOME' },
  napalm: { icon: marketSymbols.pyromancer, name: 'NAPALM' },
  bloom: { icon: marketSymbols.blight, name: 'SPORE BLOOM' },
  chrono: { icon: marketSymbols.chrono, name: 'BULLET TIME' },
  muster: { icon: marketSymbols.warden, name: 'MIDNIGHT MUSTER' },
  fist: { icon: marketSymbols.breaker, name: 'TITAN FIST' },
};

const textCache = new WeakMap<HTMLElement, string>();
function setText(el: HTMLElement, text: string): void {
  if (textCache.get(el) === text) return;
  textCache.set(el, text);
  el.textContent = text;
}

const styleCache = new WeakMap<HTMLElement, Map<string, string>>();
function setStyle(el: HTMLElement, prop: string, value: string): void {
  let props = styleCache.get(el);
  if (!props) {
    props = new Map();
    styleCache.set(el, props);
  }
  if (props.get(prop) === value) return;
  props.set(prop, value);
  el.style.setProperty(prop, value);
}

const goldFormat = new Intl.NumberFormat();
const compactGold = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
function displayGold(n: number): string {
  return (n >= 100000 ? compactGold : goldFormat).format(n);
}

function formatCost(n: number): string {
  if (n >= 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K G`;
  return `${n.toLocaleString()} G`;
}

function unlockStatus(cost: number): string {
  const shortfall = cost - save.gold;
  return shortfall > 0 ? `Need ${formatCost(shortfall)} more` : 'Available';
}

function updateMuteIcons(): void {
  const icon = save.muted ? SVG.soundOff : SVG.soundOn;
  for (const button of [btnMute, btnTitleMute, btnPauseMute]) {
    button.innerHTML = icon;
    button.setAttribute('aria-label', save.muted ? 'Turn sound on' : 'Mute sound');
  }
}

function updateMusicButton(): void {
  btnSettingsMusic.setAttribute('aria-checked', String(!save.musicMuted));
}

function toggleMute(): void {
  sound.unlock();
  save.muted = !save.muted;
  sound.setMuted(save.muted);
  writeSave(save);
  updateMuteIcons();
}

function toggleMusic(): void {
  sound.unlock();
  save.musicMuted = !save.musicMuted;
  sound.setMusicMuted(save.musicMuted);
  writeSave(save);
  updateMusicButton();
}

function setActiveTab(tab: HomeTab): void {
  if (recruitStep(save) === 'purchase') tab = 'market';
  activeTab = tab;
  tabPlay.classList.toggle('hidden', tab !== 'play');
  tabMarket.classList.toggle('hidden', tab !== 'market');
  tabWorlds.classList.toggle('hidden', tab !== 'worlds');
  overlayTitle.classList.toggle('sheet-open', tab !== 'play');

  for (const item of [navPlay, navMarket, navWorlds]) {
    if (item.dataset.tab === tab) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  navPlay.classList.toggle('active', tab === 'play');
  navMarket.classList.toggle('active', tab === 'market');
  navWorlds.classList.toggle('active', tab === 'worlds');

  if (tab === 'worlds') {
    const currentStage = crossingById(save.selectedStage) ?? STAGES.find((s) => s.id === save.selectedStage);
    if (currentStage?.worldId) selectedWorldId = currentStage.worldId;
    renderWorldsTab();
    const current = worldStagesGrid.querySelector<HTMLElement>('.active');
    const list = worldStagesGrid.parentElement!;
    list.scrollTop = 0;
    if (worldRewards.hidden && current) {
      // Bring the selection into view starting on a whole row, even with wrapped records.
      const bottom = current.getBoundingClientRect().bottom;
      if (bottom > list.getBoundingClientRect().bottom) {
        let first: Element = current;
        while (first.previousElementSibling && bottom - first.previousElementSibling.getBoundingClientRect().top <= list.clientHeight) {
          first = first.previousElementSibling;
        }
        list.scrollTop = first.getBoundingClientRect().top - list.getBoundingClientRect().top;
      }
    }
  } else if (tab === 'market') {
    setActiveMarketTab(activeMarketTab);
  }
}

function selectStage(stageId: number, switchToPlay = false): void {
  sound.unlock();
  save.selectedStage = stageId;
  writeSave(save);
  engine.loadStage(stageId, false);
  if (switchToPlay) setActiveTab('play');
  renderHome();
}

function recruitStep(current: SaveData): 'training' | 'purchase' | null {
  // The holiday bridge matches any squad, so a brand-new player may go straight there.
  if (isHoliday(current.selectedStage)) return null;
  if (current.unlockedStage > 1 || current.squadLevel > 1 || current.damageLevel > 1 || current.fireRateLevel > 1) return null;
  if (!current.tutorialCompleted) return 'training';
  // A graduate from an older save may already have spent the reward in the Market.
  return current.gold >= TUTORIAL_GRADUATION_BONUS ? 'purchase' : null;
}

function openSquadMarket(): void {
  activeMarketTab = 'squad';
  setActiveTab('market');
  armoryGrid.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true });
}

function getStatUpgrades(guided: boolean) {
  const stats = [
    { key: 'squadLevel', title: 'Starting squad', baseCost: 300, format: (s: SaveData) => `${getStartingSquad(s)} troops` },
    { key: 'damageLevel', title: 'Shot damage', baseCost: 350, format: (s: SaveData) => String(Math.round(getBulletDamage(s) * 10)) },
    { key: 'fireRateLevel', title: 'Fire rate', baseCost: 400, format: (s: SaveData) => `${getFireRate(s).toFixed(1)}/s` },
  ] as const;
  return stats.map(({ key, title, baseCost, format }) => {
    const level = save[key];
    const cost = guided && key === 'squadLevel' ? TUTORIAL_GRADUATION_BONUS : getUpgradeCost(level, baseCost);
    return { key, title, level, value: format(save), nextValue: format({ ...save, [key]: level + 1 }), cost };
  });
}

/** One next step after a defeat: the most useful upgrade the player can afford, or a tip about what beat them. */
function renderDefeatStep(snap: HudSnapshot, tipOnly: boolean): void {
  const upgrade = tipOnly ? null : nextUpgrade(snap.defeat?.cause, getStatUpgrades(false), save.gold);
  btnDefeatUpgrade.classList.toggle('hidden', !upgrade);
  btnDefeatUpgrade.disabled = false;
  const tip = document.getElementById('def-tip')!;
  tip.classList.toggle('hidden', !!upgrade || !snap.defeat || !!snap.trial);
  tip.textContent = snap.defeat ? 'Tip: ' + snap.defeat.tip : '';
  if (!upgrade) return;
  const name = btnDefeatUpgrade.querySelector('b')!;
  const price = btnDefeatUpgrade.querySelector('.def-upgrade-price')!;
  name.textContent = 'Upgrade ' + upgrade.title.toLowerCase();
  btnDefeatUpgrade.querySelector('small')!.textContent = `${upgrade.value} → ${upgrade.nextValue}`;
  price.textContent = formatCost(upgrade.cost);
  btnDefeatUpgrade.onclick = async () => {
    sound.unlock();
    btnDefeatUpgrade.disabled = true;
    const purchased = await updateWallet(save, current => {
      if (current[upgrade.key] !== upgrade.level || current.gold < upgrade.cost) return false;
      current.gold -= upgrade.cost;
      current[upgrade.key]++;
      return true;
    });
    if (purchased) sound.playAction('coins');
    engine.setSave(save);
    renderHome();
    // Another tab may have spent the gold first. The button stays in place so Retry never moves.
    name.textContent = purchased ? upgrade.title + ' upgraded' : 'Not enough gold';
    price.textContent = purchased ? '✓' : '';
    setText(hudGold, displayGold(save.gold));
    btnRetry.focus({ preventScroll: true });
  };
}

function setActiveMarketTab(sub: MarketSubTab): void {
  if (recruitStep(save) === 'purchase') sub = 'squad';
  if (sub === 'commanders' && save.selectedCommander) viewedCommander = save.selectedCommander;
  activeMarketTab = sub;
  mtabCommanders.classList.toggle('active', sub === 'commanders');
  mtabSquad.classList.toggle('active', sub === 'squad');
  mtabWeapons.classList.toggle('active', sub === 'weapons');
  mtabCommanders.setAttribute('aria-selected', String(sub === 'commanders'));
  mtabSquad.setAttribute('aria-selected', String(sub === 'squad'));
  mtabWeapons.setAttribute('aria-selected', String(sub === 'weapons'));

  mpanelCommanders.classList.toggle('hidden', sub !== 'commanders');
  mpanelSquad.classList.toggle('hidden', sub !== 'squad');
  mpanelWeapons.classList.toggle('hidden', sub !== 'weapons');
  marketScroll.scrollTop = 0;
  renderMarketTab();
}

function renderMarketTab(): void {
  renderAmmoCollection();
  supplyOrder.render();
  const step = recruitStep(save);
  const guided = step === 'purchase';
  const stats = getStatUpgrades(guided);
  const unlocked = getUnlockedWeapons(save);
  if (activeMarketTab === 'commanders') {
    marketUnlockedCount.textContent = `${save.unlockedCommanders.length} / ${COMMANDER_CATALOG.length} recruited`;
  } else if (activeMarketTab === 'squad') {
    const totalLv = save.squadLevel + save.damageLevel + save.fireRateLevel;
    marketUnlockedCount.textContent = `Level ${totalLv} total`;
  } else {
    marketUnlockedCount.textContent = `${unlocked.length} / ${WEAPON_CATALOG.length} weapons`;
  }

  commanderGrid.innerHTML = '';
  for (const cmd of [...COMMANDER_CATALOG].sort((a, b) => a.bossStage - b.bossStage)) {
    const owned = save.unlockedCommanders.includes(cmd.id);
    const equipped = owned && save.selectedCommander === cmd.id;
    const lv = getCommanderLevel(save, cmd.id);
    const portrait = `<img class="cmd-portrait" src="./market/${cmd.id}.webp" alt="" />`;
    const status = equipped ? 'Active' : owned ? 'Owned' : 'Stage ' + cmd.bossStage;
    if (cmd.id !== viewedCommander) {
      const row = document.createElement('button');
      row.className = 'commander-row';
      row.style.setProperty('--commander', cmd.accent);
      row.innerHTML = `${portrait}<strong>${cmd.name}</strong>
        <span class="cmd-row-status">${status}${owned ? ` · Lv. ${lv}` : ''}</span><span aria-hidden="true">›</span>`;
      row.addEventListener('click', () => {
        viewedCommander = cmd.id;
        renderMarketTab();
        marketScroll.scrollTop = 0;
        commanderGrid.querySelector<HTMLElement>('.cmd-name')?.focus({ preventScroll: true });
      });
      commanderGrid.appendChild(row);
      continue;
    }
    const maxed = owned && lv >= cmd.maxLevel;
    const cost = getCommanderUpgradeCost(cmd, lv);
    const canBuy = owned && !maxed && save.gold >= cost;

    const card = document.createElement('div');
    card.className = `commander-card${equipped ? ' equipped' : ''}`;

    card.style.setProperty('--commander', cmd.accent);
    const nextLv = lv + 1;
    const showNext = owned && !maxed;
    const rows = cmd.upgradeStats.map(stat => `
      <tr><th scope="row">${stat.label}</th><td>${stat.value(lv)}</td>
      ${showNext ? `<td>${stat.value(nextLv)}</td>` : ''}</tr>`).join('');
    card.innerHTML = `
      <div class="cmd-top">
        ${portrait}
        <div><div class="cmd-state">${status}</div><h3 class="cmd-name" tabindex="-1">${cmd.name}</h3></div>
        <span class="cmd-badge">${owned ? `Lv. ${lv} / ${cmd.maxLevel}` : "Boss reward"}</span>
      </div>
      <p class="cmd-ability"><strong>${cmd.ultName}.</strong> ${cmd.id === 'pyromancer' || cmd.id === 'blight' ? cmd.passive(lv) + ' ' : ''}${cmd.describeUltimate(lv)}</p>
      <table class="cmd-stats" aria-label="${cmd.name} upgrade effects">
        <thead><tr><th scope="col">Upgrade effect</th><th scope="col">Lv. ${lv}</th>
          ${showNext ? `<th scope="col">Lv. ${nextLv}</th>` : ''}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="cmd-actions">
        ${owned && !equipped ? '<button class="cmd-btn cmd-equip">Equip</button>' : ''}
        <button class="cmd-btn cmd-upg${canBuy ? ' affordable' : ''}"${canBuy ? '' : ' disabled'}>
          ${!owned ? 'Defeat ' + cmd.name + ' on stage ' + cmd.bossStage : maxed ? 'Max level' : `Upgrade to Lv. ${nextLv} · ${formatCost(cost)}`}
        </button>
      </div>
    `;

    if (owned) {
      card.querySelector('.cmd-equip')?.addEventListener('click', () => {
        if (save.selectedCommander === cmd.id) return;
        sound.unlock();
        save.selectedCommander = cmd.id;
        writeSave(save);
        sound.playAction('equip');
        engine.setSave(save);
        renderHome();
      });
      card.querySelector('.cmd-upg')?.addEventListener('click', () => {
        if (!canBuy) return;
        sound.unlock();
        save.gold -= cost;
        save.commanderLevels[cmd.id] = lv + 1;
        writeSave(save);
        sound.playAction('coins');
        engine.setSave(save);
        renderHome();
      });
    }
    commanderGrid.prepend(card);
  }

  const preview = document.getElementById('squad-preview')!;
  const holiday = isHoliday(save.selectedStage);
  const campaign = holiday || (save.selectedStage <= STAGES.length && save.selectedStage > 0);
  preview.hidden = !campaign;
  if (campaign && activeMarketTab === 'squad') {
    const veterans = veteranGuard(save, save.selectedStage);
    const base = getStartingSquad(save);
    document.getElementById('preview-stage')!.textContent = guided ? 'BOOT CAMP COMPLETE' : holiday ? 'HOLIDAY' : `STAGE ${save.selectedStage}`;
    document.getElementById('preview-count')!.textContent = `${base + veterans} troops`;
    document.getElementById('preview-detail')!.textContent = veterans
      ? `${base} base + ${veterans} veteran${veterans === 1 ? '' : 's'}` : 'Starting formation';
    const portrait = document.querySelector<HTMLImageElement>('#squad-look-thumb')!.src;
    for (const img of preview.querySelectorAll('img')) img.src = portrait;
  }
  squadBrief.classList.toggle('hidden', !guided);
  squadBrief.textContent = 'Use your reward to start every stage with 3 more troops.';
  btnMarketPlay.classList.toggle('hidden', guided || save.selectedStage === 99);
  btnMarketPlay.textContent = step === 'training' ? 'Start Boot Camp' : holiday ? 'Play holiday stage ' + holidayNumber(save.selectedStage)
    : crossingById(save.selectedStage) ? 'Play crossing' : 'Play stage ' + save.selectedStage;
  armoryGrid.classList.toggle('guided', guided);
  armoryGrid.innerHTML = '';
  for (const u of stats) {
    if (guided && u.key !== 'squadLevel') continue;
    const canBuy = save.gold >= u.cost;
    const btn = document.createElement('button');
    btn.className = `upgrade-card${canBuy ? ' affordable' : ''}`;
    btn.disabled = !canBuy;
    btn.innerHTML = `
      <span class="upg-icon" aria-hidden="true">${SVG[u.key]}</span>
      <span class="upg-copy">
        <span class="upg-title">${u.title}</span>
        <span class="upg-lvl">Level ${u.level} → ${u.level + 1}</span>
        <span class="upg-val">${u.value} <span>→</span> <b>${u.nextValue}</b></span>
      </span>
      <span class="upg-price">
        <span class="upg-cost">${guided ? 'Buy · ' : ''}${formatCost(u.cost)}</span>
        ${canBuy ? '' : `<span class="upg-shortfall">${formatCost(u.cost - save.gold)} short</span>`}
      </span>
    `;
    btn.addEventListener('click', async () => {
      sound.unlock();
      btn.disabled = true;
      const purchased = await updateWallet(save, current => {
        if (current[u.key] !== u.level || current.gold < u.cost || (recruitStep(current) === 'purchase') !== guided) return false;
        current.gold -= u.cost;
        current[u.key]++;
        return true;
      });
      if (purchased) sound.playAction('coins');
      engine.setSave(save);
      renderHome();
      if (guided && purchased) btnMarketPlay.focus();
    });
    armoryGrid.appendChild(btn);
  }

  weaponGrid.innerHTML = '';
  for (const item of WEAPON_CATALOG) {
    const owned = isWeaponUnlocked(save, item.kind);
    const lv = getWeaponLevel(save, item.kind);
    const maxed = owned && lv >= item.maxLevel;
    const cost = owned ? getWeaponUpgradeCost(item, lv) : item.unlockCost;
    const canBuy = !maxed && save.gold >= cost;

    const card = document.createElement('button');
    card.className = `weapon-card${owned ? '' : ' locked'}${maxed ? ' maxed' : ''}${canBuy ? ' affordable' : ''}`;
    card.disabled = !canBuy;

    const pipsHtml = owned
      ? `<div class="wpn-pips">${Array.from({ length: item.maxLevel }, (_, i) => `<i class="wpn-pip${i < lv ? ' on' : ''}"></i>`).join('')}</div>`
      : '';
    const nextHtml = owned ? `<div class="wpn-next">${getWeaponUpgradeSummary(item, lv)}</div>` : '';

    const badgeText = !owned ? unlockStatus(item.unlockCost) : maxed ? 'MAX' : `LV.${lv}`;
    const ctaText = !owned ? `Unlock · ${formatCost(cost)}` : maxed ? 'Max level' : `Upgrade · ${formatCost(cost)}`;

    card.innerHTML = `
      <div class="wpn-top">
        <img class="wpn-portrait" src="./market/${item.kind}.webp" alt="" />
        <span class="wpn-badge${!owned ? ' locked' : maxed ? ' max' : ''}">${badgeText}</span>
      </div>
      <div class="wpn-name">${item.name}</div>
      <div class="wpn-tag">${item.tag}</div>
      ${pipsHtml}
      ${nextHtml}
      <div class="wpn-cta">${ctaText}</div>
    `;

    card.addEventListener('click', async () => {
      if (!canBuy) return;
      sound.unlock();
      if (!owned && !await confirmAction('Unlock ' + item.name + '?', item.tag, 'Unlock for ' + formatCost(cost))) return;
      card.disabled = true;
      const purchased = await updateWallet(save, current => {
        if (current.gold < cost || isWeaponUnlocked(current, item.kind) !== owned || getWeaponLevel(current, item.kind) !== lv) return false;
        current.gold -= cost;
        if (!owned) current.unlockedWeapons = [...getUnlockedWeapons(current), item.kind];
        current.weaponLevels[item.kind] = owned ? lv + 1 : 1;
        return true;
      });
      if (purchased) sound.playAction('coins');
      engine.setSave(save);
      renderHome();
    });
    weaponGrid.appendChild(card);
  }
}

function renderAmmoCollection(): void {
  const earned = document.getElementById('ammo-list')!;
  const locked = document.getElementById('locked-ammo-list')!;
  earned.replaceChildren();
  locked.replaceChildren();
  for (const m of MASTERIES) {
    const owned = hasAmmo(save, m.ammo);
    const item = document.createElement('li');
    const name = document.createElement('b');
    name.textContent = m.label;
    const detail = document.createElement('small');
    if (owned) {
      name.textContent = '✓ ' + m.label;
      detail.textContent = m.effect;
    } else {
      detail.textContent = 'World ' + m.world + ' · Open the chest in ' + m.name;
    }
    item.append(name, detail);
    (owned ? earned : locked).append(item);
  }
  document.getElementById('ammo-count')!.textContent = earned.childElementCount + '/' + MASTERIES.length + ' unlocked';
  document.getElementById('locked-ammo')!.hidden = !locked.childElementCount;
}

type BossContract = typeof CONTRACTS[number];

function contractRewardRows(contract: BossContract): HTMLElement[] {
  const trail = TRAILS.find(t => t.trophy === contract.trophy)!;
  const earned = !!save.trophies?.includes(contract.trophy);
  const rewards = [
    {slot: 'Helmet', name: contract.prize, image: uniformPortrait(save.equippedUniform ?? null, contract.trophy),
      equipped: save.equippedTrophy === contract.trophy, apply: () => { save.equippedTrophy = contract.trophy; }},
    {slot: 'Trail', name: trail.name, image: trailImage(trail.id),
      equipped: save.equippedTrail === trail.id, apply: () => { save.equippedTrail = trail.id; }},
  ];
  return rewards.map(reward => {
    const row = document.createElement('div');
    row.className = 'contract-prize';
    const portrait = document.createElement('span');
    portrait.className = 'prize-portrait' + (reward.slot === 'Helmet' ? ' helm' : '');
    const image = document.createElement('img');
    image.src = reward.image;
    image.alt = '';
    portrait.append(image);
    const copy = document.createElement('div');
    const status = document.createElement('small');
    status.className = earned ? 'earned-line' : '';
    status.textContent = (earned ? '✓ Earned' : 'Locked') + ' · ' + reward.slot;
    const name = document.createElement('b');
    name.textContent = reward.name;
    copy.append(status, name);
    row.append(portrait, copy);
    if (earned) {
      const equip = document.createElement('button');
      equip.className = 'contract-equip';
      equip.disabled = reward.equipped;
      equip.textContent = reward.equipped ? 'Equipped' : 'Equip';
      equip.setAttribute('aria-label', reward.name + (reward.equipped ? ' equipped' : ', equip'));
      equip.onclick = () => {
        if (!save.trophies?.includes(contract.trophy)) return;
        reward.apply();
        writeSave(save);
        engine.setSave(save);
        if (lastSnap) handleHud(lastSnap);
        renderChallenges();
        sound.playAction('equip');
      };
      row.append(equip);
    }
    return row;
  });
}

function renderChallenges(): void {
  const crossing = CROSSINGS[selectedWorldId - 1];
  const card = document.querySelector<HTMLButtonElement>('#world-crossing')!;
  card.disabled = !canCross(save, crossing);
  card.querySelector('b')!.textContent = crossing.name;
  const ammo = crossing.prize;
  card.querySelector('.mode-card-icon')!.innerHTML = upgradeIcons[ammo.ammo];
  card.querySelector('small')!.textContent = card.disabled
    ? 'Clear stage ' + ammo.world * STAGES_PER_WORLD + ' to enter'
    : crossing.destination.name + ' · ' + (hasAmmo(save, ammo.ammo) ? '✓ ' : '') + ammo.label;
  card.onclick = () => { void engine.startGame(crossing.id); showDragHintBriefly(); };
  const contracts = document.getElementById('world-contracts')!;
  contracts.replaceChildren();

  for (const c of CONTRACTS.filter(c => Math.ceil(c.stage / STAGES_PER_WORLD) === selectedWorldId)) {
    const trail = TRAILS.find(t => t.trophy === c.trophy);
    const owned = !!save.contracts?.includes(c.trophy);
    const earned = !!save.trophies?.includes(c.trophy);
    const eligible = clearedStage(save, c.stage);
    const row = document.createElement('div');
    row.className = 'contract-card';
    row.id = 'contract-' + c.id;
    const prizes = document.createElement('div');
    if (!earned) prizes.className = 'contract-bundle';
    prizes.append(...contractRewardRows(c));
    row.append(prizes);
    const footer = document.createElement('div');
    footer.className = 'contract-footer';
    const info = document.createElement('span');
    info.textContent = c.boss;
    footer.append(info);
    if (!earned) {
      const heading = document.createElement('div');
      heading.className = 'contract-title';
      heading.innerHTML = `<b>${c.boss}</b><span>${mobHealth(c.hp).toLocaleString()} HP</span>`;
      row.prepend(heading);
      const rule = document.createElement('p');
      rule.textContent = c.twist;
      row.append(rule);
      info.textContent = !owned && eligible && save.gold < c.fee
        ? `Need ${c.fee - save.gold} G more`
        : trail ? 'Win both rewards' : 'Win the helmet';
    }
    const start = document.createElement('button');
    start.className = earned ? 'contract-rematch' : 'contract-sign';
    start.disabled = !owned && (!eligible || save.gold < c.fee);
    start.textContent = owned ? 'Free rematch' : eligible ? 'Sign for ' + c.fee + ' G' : 'Clear stage ' + c.stage;
    start.onclick = async () => {
      if (!owned && !await confirmAction('Sign the ' + c.boss + ' contract?', 'Win to earn ' + c.prize + (trail ? ' and ' + trail.name : '') + '. Rematches are free.', 'Sign for ' + c.fee + ' G')) return;
      start.disabled = true;
      if (!await updateWallet(save, current => openContract(current, c.trophy))) {
        renderHome();
        return;
      }
      engine.startGame(c.id);
    };
    footer.append(start);
    row.append(footer);
    contracts.append(row);
  }
}

function starGoals(stars: number, bonus?: 'defense' | 'squad'): string {
  const goals = [
    ['Stage clear', stars > 0],
    ['No breaches', stars === 3 || (stars === 2 && bonus === 'defense')],
    [STAR_SQUAD_TARGET + '+ troops', stars === 3 || (stars === 2 && bonus === 'squad')],
  ] as const;
  return goals.map(([label, met], index) => {
    const unknown = stars === 2 && !bonus && index !== 0;
    const mark = unknown ? '·' : met ? '★' : '☆';
    const status = unknown ? 'Goal detail unavailable for this save' : met ? 'Earned' : 'Open';
    return `<span class="star-goal${met ? ' earned' : ''}" aria-label="${label}: ${status}"><b aria-hidden="true">${mark}</b> ${label}</span>`;
  }).join('');
}

/** 1 to 5, as shown to the player. */
const holidayNumber = (stageId: number): number => HOLIDAY_STAGE_IDS.indexOf(stageId) + 1;

/** The holiday advert on the home screen, which turns into the way back once its world is on show. */
function renderHolidayPromo(): void {
  const there = isHoliday(save.selectedStage);
  holidayPromo.classList.toggle('hidden', !there && !holidaySeason());
  holidayPromo.classList.toggle('back', there);
  if (there) {
    holidayPromo.innerHTML = `${SVG.chevronLeft} Back to campaign`;
    return;
  }
  const stars = holidayStarTotal(save);
  const cue = stars ? `★ ${stars}/${HOLIDAY_STAGE_IDS.length * 3}` : 'All levels';
  holidayPromo.innerHTML = `${upgradeIcons['perk-cryo']}<span>${HOLIDAY_NAME}<small>${cue}</small></span>${SVG.chevronRight}`;
}
const openHoliday = (): void => selectStage(holidayEntryStage(save), true);

function renderWorldsTab(): void {
  worldHoliday.innerHTML = `${SVG.present}<span class="hp-text"><strong>${HOLIDAY_NAME}</strong>
    <span>Set for squad level ${Math.round(squadLevelOf(save))}</span></span><b class="hp-stars">★ ${holidayStarTotal(save)}/${HOLIDAY_STAGE_IDS.length * 3}</b>`;
  renderChallenges();
  const totalStars = getTotalStars(save);
  worldsProgressMeta.textContent = `★ ${totalStars} / ${STAGES.length * 3}`;
  const nextChest = getNextUnclaimedChest(save);
  starChestBar.classList.toggle('hidden', !nextChest && totalStars === 0);
  if (nextChest) {
    const ready = totalStars >= nextChest.stars;
    const pct = Math.min(100, Math.round((totalStars / nextChest.stars) * 100));
    scbLabel.textContent = ready ? `${nextChest.stars}-star chest ready` : `★ ${totalStars} / ${nextChest.stars} to next chest`;
    scbFill.style.width = `${pct}%`;
    btnClaimChest.textContent = ready ? `Claim +${formatCost(nextChest.gold)}` : `+${formatCost(nextChest.gold)}`;
    btnClaimChest.disabled = !ready;
    btnClaimChest.classList.toggle('ready', ready);
  } else {
    scbLabel.textContent = `★ ${totalStars} · ALL CHESTS CLAIMED`;
    scbFill.style.width = '100%';
    btnClaimChest.textContent = 'DONE';
    btnClaimChest.disabled = true;
    btnClaimChest.classList.remove('ready');
  }

  worldTabs.innerHTML = '';
  for (const w of WORLDS) {
    const theme = BIOME_THEMES[w.biome];
    const stars = worldStars(save, w);
    const maxStars = w.stageIds.length * 3;
    const perfect = stars === maxStars;
    const clears = w.stageIds.filter(id => clearedStage(save, id)).length;
    const cleared = clears === w.stageIds.length;
    const selected = selectedWorldId === w.id;
    const state = perfect ? 'World complete' : cleared ? 'All stages cleared' : 'World progress';
    const btn = document.createElement('button');
    btn.className = `world-tab${selectedWorldId === w.id ? ' active' : ''}`;
    btn.style.setProperty('--biome', theme.accentCss);
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(selected));
    btn.setAttribute('aria-label', w.name + ', ' + state + ', ' + stars + ' of ' + maxStars + ' stars');
    btn.title = w.name;
    btn.innerHTML = `<i class="world-tab-dot"></i><span>W${w.id}</span>`;
    if (cleared) {
      const mark = document.createElement('span');
      mark.className = 'world-tab-check' + (perfect ? ' perfect' : '');
      mark.textContent = '✓';
      mark.setAttribute('aria-hidden', 'true');
      btn.append(mark);
    }
    if (selected) {
      worldCompletion.classList.toggle('perfect', perfect);
      worldCompletion.parentElement!.style.setProperty('--biome', theme.accentCss);
      document.getElementById('world-completion-title')!.textContent = w.name;
      document.getElementById('world-completion-stages')!.textContent = perfect ? 'Complete · ' : clears + '/' + w.stageIds.length + ' stages · ';
      document.getElementById('world-completion-stars')!.textContent = '★ ' + stars + '/' + maxStars;
    }
    btn.addEventListener('click', () => {
      if (selectedWorldId === w.id) return;
      selectedWorldId = w.id;
      worldRewards.hidden = true;
      worldCompletion.setAttribute('aria-expanded', 'false');
      worldStagesGrid.parentElement!.scrollTop = 0;
      renderWorldsTab();
      worldTabs.querySelector<HTMLButtonElement>('[aria-selected="true"]')!.focus({preventScroll: true});
    });
    worldTabs.appendChild(btn);
  }

  // Reveal only the selected tab; leave the vertical stage list where the player put it.
  const active = worldTabs.querySelector<HTMLElement>('[aria-selected="true"]')!;
  const rail = worldTabs.getBoundingClientRect();
  const tab = active.getBoundingClientRect();
  if (tab.right > rail.right) worldTabs.scrollLeft += tab.right - rail.right;
  else if (tab.left < rail.left) worldTabs.scrollLeft -= rail.left - tab.left;

  const world = WORLDS.find((w) => w.id === selectedWorldId) ?? WORLDS[0];
  const film = document.getElementById('world-film')!;
  film.setAttribute('aria-label', 'Watch introduction to ' + world.name);
  film.onclick = () => engine.replayIntro(world.id);
  const uniform = UNIFORMS[world.biome];
  const stars = worldStars(save, world);
  const maxStars = world.stageIds.length * 3;
  const reward = document.getElementById('uniform-reward')!;
  reward.style.setProperty('--biome', BIOME_THEMES[world.biome].accentCss);
  document.querySelector<HTMLImageElement>('#world-uniform-image')!.src = uniformPortrait(world.biome, null);
  document.getElementById('world-uniform-name')!.textContent = uniform.name;
  const locked = stars < maxStars;
  reward.classList.toggle('locked', locked);
  const state = locked ? 'Locked' : save.equippedUniform === world.biome ? '✓ Earned · Equipped' : '✓ Earned';
  const progress = document.getElementById('world-uniform-stars')!;
  progress.innerHTML = locked ? '<i aria-hidden="true">' + SVG.lock + '</i>' : '';
  progress.append(state + ' · ' + stars + '/' + maxStars + ' stars');
  reward.onclick = () => appearance.open(world.biome);
  const commander = commanderAtStage(world.id * STAGES_PER_WORLD)!;
  const mastery = MASTERIES.find(m => m.world === world.id)!;
  document.querySelector<HTMLImageElement>('#world-commander')!.src = `./market/${commander.id}.webp`;
  const commanderEarned = clearedStage(save, commander.bossStage);
  const crossing = document.querySelector<HTMLButtonElement>('#world-crossing')!;
  const prerequisite = 'Clear stage ' + commander.bossStage;
  const rewards = [
    {
      name: commander.name + ' · Commander', earned: commanderEarned,
      hint: (save.unlockedCommanders.includes(commander.id) ? 'Already owned · ' : '') + 'Defeat stage ' + commander.bossStage,
      icon: `<img src="./market/${commander.id}.webp" alt="" />`,
      target: commander.bossStage <= save.unlockedStage ? '.boss-stage' : null,
    },
    {
      name: mastery.label, earned: hasAmmo(save, mastery.ammo), icon: upgradeIcons[mastery.ammo],
      hint: crossing.disabled ? prerequisite + ' to unlock the crossing' : 'Reach the chest in ' + mastery.name + ' · Crossing',
      target: crossing.disabled ? null : '#world-crossing',
    },
    { name: uniform.name, earned: !locked, preview: reward, target: null },
    ...CONTRACTS.filter(c => world.stageIds.includes(c.stage)).flatMap(c => {
      const prizes = [{ name: c.prize + ' · ' + c.type, image: uniformPortrait(save.equippedUniform ?? null, c.trophy) }];
      const trail = TRAILS.find(t => t.trophy === c.trophy);
      if (trail) prizes.push({ name: trail.name.endsWith(' Trail') ? trail.name : trail.name + ' · Trail', image: trailImage(trail.id) });
      const earned = !!save.trophies?.includes(c.trophy);
      const signed = save.contracts?.includes(c.trophy);
      const selector = '#contract-' + c.id + ' .contract-footer button';
      const start = document.querySelector<HTMLButtonElement>(selector)!;
      const hint = signed ? 'Win the rematch' : !clearedStage(save, c.stage) ? prerequisite + ' to unlock the contract'
        : save.gold < c.fee ? `Need ${c.fee - save.gold} G more to sign`
        : `${c.boss} · Sign for ${c.fee} G`;
      return prizes.map(({name, image}) => ({
        name, earned, hint, icon: `<img src="${image}" alt="" />`,
        target: start.disabled ? null : selector,
      }));
    }),
  ];
  const collected = rewards.filter(r => r.earned).length + '/' + rewards.length;
  const nextReward = rewards.find(r => !r.earned && r.target);
  document.getElementById('world-completion-stages')!.append(collected + ' rewards');
  const list = document.getElementById('reward-list')!;
  list.replaceChildren(...rewards.map(r => {
    const li = document.createElement('li');
    li.classList.toggle('earned', r.earned);
    li.classList.toggle('next-reward', r === nextReward);
    if ('preview' in r && r.preview) {
      li.append(r.preview);
      return li;
    }
    // A shortcut reveals the exact action. Only that action can launch a run or spend gold.
    const target = !r.earned && r.target;
    const row = document.createElement(target ? 'button' : 'div');
    row.className = 'reward-row';
    row.innerHTML = `<span class="reward-icon" aria-hidden="true">${r.icon}</span><span><b></b><small></small></span>`;
    row.querySelector('b')!.textContent = r.name;
    row.querySelector('small')!.textContent = r.earned ? '✓ Earned' : r.hint;
    if (target) {
      row.onclick = () => {
        const destination = tabWorlds.querySelector<HTMLButtonElement>(target);
        if (!destination || destination.disabled) return;
        worldRewards.hidden = true;
        worldCompletion.setAttribute('aria-expanded', 'false');
        destination.focus({ preventScroll: true });
        destination.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'instant' : 'smooth' });
      };
    }
    li.append(row);
    return li;
  }));
  const worldStages = STAGES.filter((s) => world.stageIds.includes(s.id));

  worldStagesGrid.innerHTML = '';
  for (const s of worldStages) {
    const locked = s.id > save.unlockedStage;
    const earned = save.stageStars[s.id] ?? 0;
    const theme = BIOME_THEMES[s.biome];
    const card = document.createElement('button');
    card.className = `world-stage-card${save.selectedStage === s.id ? ' active' : ''}${locked ? ' locked' : ''}`;
    card.style.setProperty('--biome', theme.accentCss);
    card.disabled = locked;
    const keep = save.keeps?.[s.id];
    const details: string[] = [];
    if (s.id === commander.bossStage) {
      card.classList.add('boss-stage');
      details.push((commanderEarned ? 'Recruited ' : 'Recruit ') + commander.name);
    }
    if (keep) details.push('Best army ' + Number(keep.survivors));
    const bonus = save.twoStarGoal?.[s.id];
    const stars = earned === 2 && !bonus
      ? '<span class="legacy-stars" title="2 stars earned, bonus goal unknown">★★<b>☆</b></span>'
      : starGoals(earned, bonus);
    const crowns = keep?.crowns ? `<b class="keep-record${keep.crowns === 3 ? ' royal' : ''}" aria-label="${Number(keep.crowns)} of 3 crowns">♛ ${Number(keep.crowns)}/3</b>` : '';
    card.innerHTML = `
      <span class="stage-index" aria-label="Stage ${s.id}">${String(s.id).padStart(2, '0')}</span>
      <span class="stage-info">
        <strong>${s.name}</strong>
        ${details.length || crowns ? `<small>${details.join(' · ')} ${crowns}</small>` : ''}
      </span>
      ${laneBadge(s.laneCount)}
      ${s.id === commander.bossStage ? `<img class="boss-portrait" src="./market/${commander.id}.webp" alt="" />` : ''}
      ${locked ? SVG.lock : `<span class="wsc-stars" aria-label="Best ${earned} of 3 stars">${stars}</span>`}
    `;
    card.addEventListener('click', () => {
      if (locked) return;
      selectStage(s.id, true);
    });
    worldStagesGrid.appendChild(card);
  }
}

function renderHome(): void {
  renderHolidayPromo();
  document.querySelector<HTMLImageElement>('#squad-look-thumb')!.src = uniformPortrait(save.equippedUniform ?? null, save.equippedTrophy ?? null, equippedLoadout(save), 128);
  const commanderLabel = document.getElementById('home-commander')!;
  const commander = COMMANDER_CATALOG.find(c => c.id === save.selectedCommander);
  if (commander) document.querySelector<HTMLImageElement>('#commander-portrait')!.src = `./market/${commander.id}.webp`;
  commanderLabel.setAttribute('aria-label', `Change commander, ${commander?.name ?? 'none'}`);
  commanderLabel.classList.toggle('hidden', !commander);
  titleGold.textContent = displayGold(save.gold);
  titleGold.setAttribute('aria-label', goldFormat.format(save.gold) + ' gold');
  overlayTitle.classList.toggle('large-wallet', save.gold >= 100000);
  updateMuteIcons();
  updateMusicButton();

  const step = recruitStep(save);
  installChip.classList.toggle('hidden', !!step || !shouldShowInstallChip());
  overlayTitle.classList.toggle('training', step === 'training');
  overlayTitle.classList.toggle('first-purchase', step === 'purchase');
  recruitBrief.classList.toggle('hidden', step !== 'training');
  btnStageOpenWorlds.classList.toggle('hidden', !!step);
  document.getElementById('stage-arrows')!.classList.toggle('hidden', !!step);
  btnEndlessQuick.classList.toggle('hidden', save.selectedStage === 99 || (!!step && !save.bestEndlessDistance));

  const guard = document.getElementById('sp-guard')!;
  const veterans = veteranGuard(save, save.selectedStage);
  const base = getStartingSquad(save);
  guard.hidden = !veterans;
  guard.innerHTML = veterans ? `${SVG.squadLevel}${base + veterans}` : '';
  guard.setAttribute('aria-label', `${base + veterans} troops including ${veterans} veteran${veterans === 1 ? '' : 's'}`);

  // Selected stage card
  const isEndlessSelected = save.selectedStage === 99;
  const crossing = crossingById(save.selectedStage);
  const holiday = holidayStage(save.selectedStage, save);
  const chosen = crossing ?? holiday ?? STAGES.find((s) => s.id === save.selectedStage) ?? STAGES[0];
  const theme = BIOME_THEMES[chosen.biome];
  overlayTitle.dataset.landscape = isEndlessSelected ? 'endless' : chosen.biome;
  overlayTitle.style.setProperty('--biome', isEndlessSelected ? '#c58bff' : theme.accentCss);

  if (step === 'training') {
    homeWorldPill.textContent = 'First mission';
    document.getElementById('recruit-detail')!.textContent =
      `Learn to steer and earn ${TUTORIAL_GRADUATION_BONUS} gold.`;
    btnPlay.setAttribute('aria-label', 'Play Boot Camp');
  } else if (isEndlessSelected) {
    homeWorldPill.textContent = `ENDLESS · BEST ${save.bestEndlessDistance}m`;
    spNum.textContent = 'Classic';
    spLanes.textContent = 'Daily bridge';
    spName.textContent = 'Endless Bridge';
    btnPlay.setAttribute('aria-label', 'Play Endless');
    btnStagePrev.disabled = false;
    btnStageNext.disabled = true;
  } else if (holiday) {
    const number = holidayNumber(holiday.id), earned = save.holidayStars?.[holiday.id] ?? 0;
    homeWorldPill.textContent = HOLIDAY_NAME;
    spNum.textContent = `Stage ${number} / ${HOLIDAY_STAGE_IDS.length}${earned ? ' · ' + '★'.repeat(earned) : ''}`;
    spLanes.textContent = `For level ${Math.round(squadLevelOf(save))}`;
    spName.textContent = holiday.name;
    btnPlay.setAttribute('aria-label', 'Play stage ' + holidayNumber(save.selectedStage));
    btnStagePrev.disabled = number === 1;
    btnStageNext.disabled = !nextPickerStage();
  } else {
    const world = WORLDS.find((w) => w.id === chosen.worldId);
    homeWorldPill.textContent = world
      ? `WORLD ${world.id} · ${world.name.toUpperCase()}`
      : theme.label.toUpperCase();
    if (crossing) homeWorldPill.textContent = world!.name + ' → ' + crossing.destination.name;
    spNum.textContent = crossing ? 'World crossing' : `Stage ${chosen.id} / ${STAGES.length}`;
    spLanes.innerHTML = laneBadge(chosen.laneCount);
    spName.textContent = chosen.name;
    btnPlay.setAttribute('aria-label', crossing ? 'Play crossing' : 'Play stage ' + chosen.id);
    btnStagePrev.disabled = chosen.id <= 1;
    btnStageNext.disabled = !nextPickerStage();
  }

  if (step === 'purchase' && (activeTab !== 'market' || activeMarketTab !== 'squad')) openSquadMarket();
  else if (activeTab === 'market') renderMarketTab();
  if (activeTab === 'worlds') renderWorldsTab();
}

function renderCoach(snap: HudSnapshot): void {
  const coach = snap.phase === 'playing' ? snap.coach : null;
  const signature = coach ? `${coach.step}|${coach.title}|${coach.text}` : '';
  if (signature !== lastCoachSignature) {
    lastCoachSignature = signature;
    coachCard.classList.toggle('hidden', !coach);
    if (coach) {
      coachStep.textContent = `LESSON ${coach.step} / ${coach.total}`;
      coachTitle.textContent = forMouse(coach.title);
      coachText.textContent = forMouse(coach.text);
      // Web Animations restart on their own: no class toggle + forced reflow to re-trigger the pop-in
      if (canAnimate && !reducedMotion) {
        coachCard.animate(
          [
            { opacity: 0, transform: 'translateY(10px) scale(0.95)' },
            { opacity: 1, transform: 'translateY(0) scale(1)' },
          ],
          { duration: 300, easing: 'cubic-bezier(0.22, 1.2, 0.36, 1)' }
        );
      }
    }
  }
  btnUltimate.classList.toggle('coach-spot', Boolean(coach?.spotUltimate) && snap.ultimateReady);
  hudTop.classList.toggle('teach-upgrades', !!coach?.spotUpgrades);
}

const FLASH_DEFAULT: Keyframe[] = [{ opacity: 0.5 }, { opacity: 0 }];
const FLASH_BREACH: Keyframe[] = [
  { opacity: 1 },
  { opacity: 0.5, offset: 0.2 },
  { opacity: 0.92, offset: 0.36 },
  { opacity: 0 },
];

function playFx(fx: FxKind): void {
  if (save.haptics) navigator.vibrate?.(fx === 'flash-red' ? 45 : 15);
  if (!canAnimate) {
    // Legacy path: CSS animation re-triggered with a forced reflow
    screenFlash.className = 'screen-flash';
    void screenFlash.offsetWidth;
    screenFlash.classList.add(fx, 'go');
    return;
  }
  // Opacity-only animation on the compositor; cancelling the previous one restarts it without a reflow
  const className = `screen-flash ${fx}`;
  if (screenFlash.className !== className) screenFlash.className = className;
  flashAnim?.cancel();
  const breach = fx === 'flash-red';
  flashAnim = screenFlash.animate(breach ? FLASH_BREACH : FLASH_DEFAULT, {
    duration: reducedMotion ? 10 : breach ? 620 : 340,
    easing: 'ease-out',
  });
}

function renderCrazyHud(snap: HudSnapshot): void {
  const live = snap.phase === 'playing' && !snap.trial && !crossingById(snap.stageId);
  const rawPct = Math.round(snap.overdrive * 100);
  const pct = rawPct >= 100 ? 100 : (rawPct & ~1);
  const ready = live && snap.ultimateReady;
  const ultSignature = `${live}|${ready}|${snap.ultimateActive}|${snap.ultimateKind}|${pct}`;
  if (ultSignature !== lastUltSignature) {
    lastUltSignature = ultSignature;
    btnUltimate.classList.toggle('hidden', !live);
    btnUltimate.classList.toggle('ready', ready);
    btnUltimate.classList.toggle('active', snap.ultimateActive);
    btnUltimate.disabled = !ready;
    btnUltimate.style.setProperty('--p', `${pct}%`);
    const meta = ULTIMATE_META[snap.ultimateKind];
    const icon = ready ? meta.icon : SVG.fireRateLevel;
    if (lastUltIcon !== icon) {
      ultIcon.innerHTML = icon;
      lastUltIcon = icon;
    }
    btnUltimate.setAttribute('aria-label', ready ? 'Activate ' + meta.name : 'Overdrive');
    ultLabel.textContent = ready ? (HAS_MOUSE ? 'SPACE' : 'TAP!') : snap.ultimateActive ? 'LIVE' : `${pct}%`;
    ultName.textContent = ready ? meta.name : 'OVERDRIVE';
  }

  const showCombo = live && !snap.isTutorial && (snap.fever || snap.combo >= 5);
  const comboSignature = `${showCombo}|${snap.fever}|${snap.comboMult}|${snap.combo}`;
  if (comboSignature !== lastComboSignature) {
    lastComboSignature = comboSignature;
    if (showCombo) dragHint.classList.add('hidden');
    comboHud.classList.toggle('hidden', !showCombo);
    comboHud.classList.toggle('fever', snap.fever);
    comboHud.classList.toggle('hot', snap.comboMult >= 2);
    comboMult.textContent = `×${snap.comboMult}`;
    comboLabel.textContent = snap.fever ? `FEVER · ${snap.combo}` : `COMBO ${snap.combo}`;
  }
  if (showCombo) setStyle(comboFill, 'transform', `scaleX(${Math.max(0, Math.min(1, snap.comboRatio)).toFixed(3)})`);

  feverVignette.classList.toggle('hidden', !(live && snap.fever));
}

/**
 * Several things often happen to the squad in one instant (a hit, a lost combo, a warning), all
 * anchored above it. A new popup that would print over a readable one is lifted clear of it instead.
 */
function placePopup(slot: PopupSlot, now: number): void {
  // Each pass clears one neighbour; a few passes are enough for the busiest moments
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (const other of popupPool) {
      const age = now - other.startedAt;
      if (other === slot || age > POPUP_CLASH_MS) continue;
      if (Math.abs(other.x - slot.x) > other.halfWidth + slot.halfWidth) continue;
      // The easing front-loads the climb, so an older popup is already near the top of its path
      const climbed = Math.min(1, age / 200) * POPUP_CLIMB * other.height;
      const tallest = Math.max(slot.height, other.height);
      const clearAbove = other.y - climbed - tallest;
      if (slot.y <= clearAbove + 1 || slot.y >= other.y + tallest) continue;
      slot.y = clearAbove;
      moved = true;
    }
    if (!moved) return;
  }
}

function spawnPopup(text: string, color: string, sx: number, sy: number, slotKey?: string): void {
  const now = performance.now();
  // A keyed popup replaces its predecessor in place; otherwise take a finished slot, or failing that
  // recycle whichever popup has been on screen the longest
  let slot: PopupSlot | null = null;
  let oldest = popupPool[0];
  for (const candidate of popupPool) {
    const busy = now - candidate.startedAt < POPUP_MS;
    if (slotKey && busy && candidate.key === slotKey) {
      slot = candidate;
      break;
    }
    if (!busy && !slot) slot = candidate;
    if (candidate.startedAt < oldest.startedAt) oldest = candidate;
  }
  slot ??= oldest;

  const el = slot.el;
  if (slot.text !== text) {
    slot.text = text;
    el.textContent = text;
  }
  if (slot.color !== color) {
    slot.color = color;
    el.style.color = color;
  }
  slot.key = slotKey ?? null;
  el.classList.toggle('jackpot', slotKey === 'jackpot');
  slot.startedAt = now;
  const room = window.innerWidth - 16;
  slot.halfWidth = Math.min(room, text.length * POPUP_CHAR) / 2;
  slot.height = POPUP_LINE * Math.ceil((text.length * POPUP_CHAR) / room);
  // Same clamp as the transform below, so labels pushed in from the screen edge compare correctly
  slot.x = Math.max(slot.halfWidth + 8, Math.min(room + 8 - slot.halfWidth, sx));
  slot.y = sy;
  placePopup(slot, now);

  // Screen position lives in the transform (never left/top), so moving a popup is layout-free
  // Percentages follow the label's own size. Reserve 6% on each edge for its 1.12× peak scale.
  const x = `clamp(calc(var(--popup-left) + 6%), calc(${sx.toFixed(1)}px - 50%), calc(100cqw - var(--popup-right) - 106%))`;
  const at = (rise: number) => {
    const y = `clamp(calc(var(--popup-top) + 6%), calc(${slot.y.toFixed(1)}px - ${rise}%), calc(100cqh - var(--popup-bottom) - 106%))`;
    return `translate3d(${x}, ${y}, 0)`;
  };
  slot.anim?.cancel();
  if (canAnimate) {
    slot.anim = el.animate(
      [
        { opacity: 0, transform: `${at(20)} scale(0.72)` },
        { opacity: 1, transform: `${at(60)} scale(1.12)`, offset: 0.2 },
        { opacity: 0, transform: `${at(180)} scale(0.95)` },
      ],
      { duration: POPUP_MS, easing: POPUP_EASING }
    );
    return;
  }
  // No Web Animations: show it statically for the same time
  el.style.transform = at(100);
  el.style.opacity = '1';
  window.clearTimeout(slot.hideTimer);
  slot.hideTimer = window.setTimeout(() => {
    el.style.opacity = '0';
  }, POPUP_MS);
}

function renderPerkDraft(snap: HudSnapshot): void {
  const draft: PerkChoice[] | null = snap.phase === 'playing' ? snap.perkDraft : null;
  if (draft) {
    const balance = snap.gold + snap.runCoins;
    const cost = snap.perkRerollCost;
    btnReroll.disabled = cost === null || balance < cost;
    setText(btnReroll, cost === null ? 'Reroll used' : `Reroll · ${cost.toLocaleString()} G`);
    setText(rerollBalance, `${balance.toLocaleString()} G available`);
  }
  const sig = draft ? draft.map((p) => `${p.id}:${p.stacks}`).join('|') : '';
  if (sig === lastPerkSignature) return;
  lastPerkSignature = sig;
  overlayPerkDraft.classList.toggle('hidden', !draft);
  if (!draft) return;

  perkCardsEl.innerHTML = '';
  for (const perk of draft) {
    const btn = document.createElement('button');
    btn.className = perk.pairs.length ? 'perk-card completes-pair' : 'perk-card';
    const pairHtml = perk.pairs.map((pair) => `<span class="perk-pair"><b>Pair: ${pair.name}</b> ${pair.desc}</span>`).join('');
    const stackHtml = perk.id !== 'aegis' && perk.stacks > 0 ? `<span class="perk-stack">LV.${perk.stacks + 1}</span>` : '';
    btn.innerHTML = `
      <span class="perk-icon">${perkIcons[perk.id]}</span>
      <span class="perk-body">
        <span class="perk-name-row">
          <span class="perk-name">${perk.name}</span>
          ${stackHtml}
        </span>
        <span class="perk-desc">${perkCardText(perk)}</span>
        ${pairHtml}
      </span>
    `;
    btn.addEventListener('click', () => {
      sound.unlock();
      engine.pickPerk(perk.id);
    });
    perkCardsEl.appendChild(btn);
  }
}

/** Snapshot of player upgrades & run perks attached to run_end diagnostics to diagnose stage difficulty. */
function buildRunLoadout(snap: HudSnapshot) {
  const weaponLevels: Record<string, number> = {};
  for (const [k, v] of Object.entries(save.weaponLevels ?? {})) {
    if (typeof v === 'number' && v > 1) weaponLevels[k] = v;
  }
  const cmd = save.selectedCommander ?? null;
  return {
    squadLevel: save.squadLevel,
    damageLevel: save.damageLevel,
    fireRateLevel: save.fireRateLevel,
    unlockedStage: save.unlockedStage,
    gold: Math.round(save.gold),
    commander: cmd,
    commanderLevel: cmd ? Math.max(1, save.commanderLevels?.[cmd] ?? 1) : 0,
    unlockedWeapons: [...(save.unlockedWeapons ?? [])],
    weaponLevels,
    supplyOrder: save.supplyOrder ?? null,
    perks: [...(snap.activePerks ?? [])],
  };
}

/** Record the starting keep and report diagnostics once per phase change. */
function trackRun(prev: HudSnapshot['phase'] | undefined, snap: HudSnapshot): void {
  if (prev === snap.phase) return;
  if (snap.phase === 'playing' && (prev === 'title' || prev === undefined || prev === 'victory' || prev === 'defeat')) {
    previousKeep = save.keeps?.[snap.stageId];
    telemetry.runStart({stageId: snap.stageId, endless: snap.isEndless, tutorial: !!snap.isTutorial});
  } else if (snap.phase === 'playing' || snap.phase === 'paused') {
    telemetry.setPlaying(snap.phase === 'playing');
  } else if (snap.phase === 'victory' || snap.phase === 'defeat' || snap.phase === 'title') {
    telemetry.runEnd({
      result: snap.phase === 'title' ? 'quit' : snap.phase,
      squad: snap.squadCount,
      distance: Math.round(snap.distanceMeters),
      progress: Math.round(snap.progress * 100),
      kills: snap.kills,
      stars: snap.phase === 'victory' ? snap.earnedStars : undefined,
      loadout: buildRunLoadout(snap),
    });
    if (snap.phase === 'defeat' && snap.isEndless) void leaderboard.endlessRunEnded(snap.endlessDaily);
    else leaderboard.hideDefeatLine();
  }
}

function showPause(snap: HudSnapshot, progress: number, showCoins: boolean): void {
  setText(pauseStatus, snap.isEndless ? (snap.endlessDaily ? 'Daily Bridge' : 'Endless Bridge') : snap.stageName);
  const stage = document.getElementById('pause-stage')!;
  stage.textContent = hudStageLabel.textContent;
  stage.hidden = snap.isTutorial || stage.textContent?.toLowerCase() === snap.stageName.toLowerCase();
  pauseSquad.querySelector('b')!.textContent = String(snap.squadCount);
  pauseSquad.setAttribute('aria-label', `${snap.squadCount} ${snap.squadCount === 1 ? 'troop' : 'troops'}`);
  pauseCoins.hidden = !showCoins;
  pauseCoins.querySelector('b')!.textContent = displayGold(snap.runCoins);
  pauseCoins.setAttribute('aria-label', `${snap.runCoins} gold collected this run`);
  const percent = Math.round(Math.max(0, Math.min(1, progress)) * 100);
  pauseTrack.setAttribute('aria-valuenow', String(percent));
  pauseTrack.setAttribute('aria-label', snap.isEndless ? 'Wave progress' : 'Run progress');
  pauseTrack.style.setProperty('--progress', percent + '%');
  document.getElementById('pause-percent')!.textContent = percent + '%';
  btnQuitPause.querySelector('span')!.innerHTML = snap.isEndless
    ? symbol('M5 21V4q4-3 8 0t7 0v10q-3 3-7 0t-8 0') : SVG.home;
  setText(btnQuitPause.querySelector('span:last-child')!, snap.isEndless ? 'End run' : 'Home');
  overlayPause.showModal();
}

function handleHud(snap: HudSnapshot): void {
  const prevPhase = lastSnap?.phase;
  const wasTitle = prevPhase === 'title';
  lastSnap = snap;
  const isPlaying = snap.phase === 'playing';
  const isTitle = snap.phase === 'title';
  if (!isPlaying || snap.coach) dragHint.classList.add('hidden');

  if (overlayPause.open && snap.phase !== 'paused') overlayPause.close();
  hudTop.classList.toggle('hidden', isTitle || snap.phase === 'paused');
  overlayTitle.classList.toggle('hidden', !isTitle);
  overlayVictory.classList.toggle('hidden', snap.phase !== 'victory');
  overlayDefeat.classList.toggle('hidden', snap.phase !== 'defeat');

  try {
    trackRun(prevPhase, snap);
  } catch { /* Never let telemetry or leaderboard side-effects block phase transitions. */ }

  renderCrazyHud(snap);
  renderGraveLantern(snap);
  renderCoach(snap);
  renderPerkDraft(snap);
  ghostRaces.render(snap);

  if (isTitle) {
    if (!wasTitle) {
      setActiveTab('play');
      renderHome();
    }
    return;
  }

  const displayedGold =
    snap.phase === 'victory' || snap.phase === 'defeat' ? snap.gold : snap.gold + snap.runCoins;
  setText(hudGold, displayGold(displayedGold));
  const crossing = crossingById(snap.stageId);
  const gateTrial = snap.trial !== null;
  renderUpgrades(snap, !crossing && !gateTrial);

  hudGold.parentElement!.classList.toggle('hidden', !!crossing || gateTrial);
  hudStageLabel.parentElement!.classList.toggle('endless-stats', snap.isEndless);
  if (snap.trial) {
    setText(hudStageLabel, `HORDE · ${snap.trial.remaining}`);
    setText(hudSquadInline, snap.squadCount + (snap.squadCount === 1 ? ' troop' : ' troops'));
  } else if (crossing) {
    setText(hudStageLabel, snap.distanceMeters >= CROSSING_BORDER ? crossing.destination.name.toUpperCase() : WORLDS[crossing.prize.world - 1].name.toUpperCase());
    setText(hudSquadInline, snap.squadCount + ' troops');
  } else if (snap.isEndless) {
    const bestLabel =
      snap.distanceMeters > 0 && snap.distanceMeters >= snap.bestEndlessDistance
        ? 'NEW BEST'
        : `BEST ${snap.bestEndlessDistance}m`;
    setText(hudStageLabel, `WAVE ${snap.endlessWave} · ${snap.distanceMeters}m`);
    setText(hudSquadInline, bestLabel);
  } else {
    setText(
      hudStageLabel,
      snap.isTutorial ? 'BOOT CAMP' : CONTRACTS.some(c => c.id === snap.stageId) ? 'CONTRACT'
        : isHoliday(snap.stageId) ? `HOLIDAY ${holidayNumber(snap.stageId)}` : `STAGE ${snap.stageId}`
    );
    setText(hudSquadInline, `${snap.squadCount} ${snap.squadCount === 1 ? 'troop' : 'troops'}`);
  }
  const progress = snap.trial ? Math.max(snap.trial.progress, 1 - snap.trial.remaining / RAIDERS) : snap.progress;
  setStyle(hudProgressFill, 'transform', `scaleX(${Math.max(0, Math.min(1, progress)).toFixed(3)})`);
  setStyle(hudTop, '--biome', BIOME_THEMES[snap.biome].accentCss);

  if (snap.phase === 'paused' && !overlayPause.open) showPause(snap, progress, !crossing && !gateTrial);

  if (snap.bossHpRatio !== null && snap.bossHpValue !== null) {
    bossBar.classList.remove('hidden', 'shielded', 'vulnerable', 'midboss');
    if (snap.bossIsMidBoss) bossBar.classList.add('midboss');
    const prefix = snap.bossIsMidBoss ? 'MID-BOSS · ' : '';
    if (snap.bossState === 'shielded') {
      bossBar.classList.add('shielded');
      setText(bossName, `${prefix}${snap.bossName ?? 'BOSS'} · SHIELDED`);
    } else if (snap.bossState === 'vulnerable') {
      bossBar.classList.add('vulnerable');
      setText(bossName, `${prefix}${snap.bossName ?? 'BOSS'} · EXPOSED ${snap.bossShattered ? 2 : 1.5}×`);
    } else {
      setText(bossName, `${prefix}${snap.bossName ?? 'BOSS'}`);
    }
    setText(bossHpText, snap.bossHpValue.toLocaleString() + ' HP');
    setStyle(bossFill, 'transform', `scaleX(${Math.max(0, Math.min(1, snap.bossHpRatio)).toFixed(3)})`);
  } else {
    bossBar.classList.add('hidden');
  }

  const cursed = snap.greed.multiplier > 1;
  greedChip.classList.toggle('hidden', !cursed);
  bossBar.classList.toggle('cursed', cursed);
  if (cursed) {
    setText(greedTimes, `BOSS ×${snap.greed.multiplier}`);
    setText(greedPrize, `${snap.greed.jackpot.toLocaleString('en-US')} G`);
  }

  // Keep the opening stage title inside the HUD, clear of the first gates.
  const opening = isPlaying && !!snap.bannerText && (snap.bannerText.startsWith('STAGE ' + snap.stageId + ': ')
    || (isHoliday(snap.stageId) && snap.bannerText === snap.stageName.toUpperCase()));
  hudMission.classList.toggle('hidden', !opening);
  if (opening) setText(hudMission, snap.stageName);
  if (snap.bannerText && isPlaying && !snap.coach && !opening) {
    setText(eventBanner, forMouse(snap.bannerText));
    eventBanner.classList.toggle('boss-arrival', /^(MID-BOSS!|BOSS!)/.test(snap.bannerText));
    eventBanner.classList.remove('hidden');
  } else {
    eventBanner.classList.add('hidden');
  }

  if (snap.phase === 'victory') {
    vicKillsLabel.textContent = 'KILLS';
    vicSquad.textContent = String(snap.squadCount);
    vicKills.textContent = String(snap.kills);
    vicCoins.textContent = `+${snap.runCoins}`;
    const worldAward = document.getElementById('vic-world-complete')!;
    worldAward.classList.toggle('hidden', !snap.uniformReward);
    if (snap.uniformReward) {
      const world = WORLDS.find(w => w.biome === snap.uniformReward);
      const stars = world && world.stageIds.length * 3;
      worldAward.textContent = world ? `🏆 ${world.name} complete · ${stars}/${stars} stars` : `🎁 ${HOLIDAY_NAME} complete`;
    }
    vicTag.textContent = snap.isTutorial ? 'BOOT CAMP' : 'STAGE CLEAR';
    vicTitle.textContent = snap.isTutorial ? 'Graduated!' : 'Victory';
    const contract = CONTRACTS.find(c => c.id === snap.stageId);
    vicCoins.parentElement!.classList.toggle('hidden', gateTrial || !!crossing || (!!contract && snap.runCoins === 0));
    const equip = document.querySelector<HTMLButtonElement>('#equip-prize')!;
    equip.classList.toggle('hidden', !snap.recruited);
    const loot = document.getElementById('victory-contract-rewards')!;
    loot.hidden = !contract;
    if (contract) {
      const key = [contract.id, save.equippedUniform, save.equippedTrophy, save.equippedTrail].join('/');
      if (loot.dataset.loadout !== key) {
        loot.replaceChildren(...contractRewardRows(contract));
        loot.dataset.loadout = key;
      }
    }
    const showStars = !gateTrial && !contract && !crossing && !snap.isTutorial && !snap.isEndless;
    const holiday = isHoliday(snap.stageId);
    vicSquadLabel.textContent = showStars ? 'SURVIVORS' : 'SQUAD';
    renderKeepResult(save, snap, previousKeep, showStars && !holiday);
    vicStars.classList.toggle('hidden', !showStars);
    if (showStars) {
      vicStars.innerHTML = starGoals(snap.earnedStars, snap.runBreaches === 0 ? 'defense' : 'squad');
      vicTag.textContent = holiday ? `HOLIDAY STAGE ${holidayNumber(snap.stageId)} CLEAR`
        : `STAGE ${snap.stageId} · ${snap.crowns === 3 ? 'ROYAL CAPTURE' : 'KEEP CAPTURED'}`;
    }
    vicNote.textContent = snap.isTutorial && snap.graduationBonus > 0 ? `+${snap.graduationBonus} G graduation bonus banked` : '';
    vicNote.classList.toggle('hidden', !vicNote.textContent);
    btnNextStage.textContent = snap.isTutorial
      ? 'Play stage 1'
      : snap.isEndless
        ? 'Play again'
        : holiday
          ? nextHolidayStage(snap.stageId) ? 'Next holiday stage' : 'Back to the campaign'
        : snap.stageId < STAGES.length
          ? `Play stage ${snap.stageId + 1}`
          : 'ENDLESS';
    const firstPurchase = snap.isTutorial && recruitStep(save) === 'purchase';
    btnVictoryMarket.classList.toggle('hidden', !showStars && !firstPurchase);
    btnVictoryMarket.classList.toggle('btn-primary', firstPurchase);
    btnVictoryMarket.classList.toggle('btn-secondary', !firstPurchase);
    btnVictoryMarket.textContent = firstPurchase ? 'Buy first upgrade' : 'Buy upgrades';
    btnNextStage.classList.toggle('hidden', firstPurchase);
    btnVictoryCamp.classList.toggle('hidden', firstPurchase);
    if (firstPurchase) {
      vicNote.classList.remove('hidden');
      vicNote.textContent = `Spend your ${TUTORIAL_GRADUATION_BONUS} G graduation bonus on three extra starting troops.`;
    } else if (showStars && snap.stageId === 1) {
      vicNote.classList.remove('hidden');
      vicNote.textContent = 'Visit the Market to upgrade your squad before Stage 2.';
    }
    if (snap.trial) {
      vicTag.textContent = 'LINKED GATES';
      vicTitle.textContent = snap.trial.sealed ? 'GATES SEALED' : 'HORDE CLEARED';
      vicNote.classList.remove('hidden');
      vicNote.textContent = `${snap.trial.shattered} giants shattered · ${snap.trial.recruits} gates caught · ${snap.squadCount} survivors`;
      btnNextStage.textContent = 'REPLAY TRIAL';
    } else if (crossing) {
      vicTag.textContent = 'AMMO CHEST';
      vicTitle.textContent = crossing.prize.label;
      vicNote.classList.remove('hidden');
      vicNote.textContent = crossing.prize.effect;
      btnNextStage.textContent = beyondCrossing(crossing) === 99 ? 'ENDLESS' : 'ENTER ' + WORLDS[crossing.prize.world].name.toUpperCase();
    } else if (contract) {
      vicTag.textContent = 'CONTRACT COMPLETE';
      vicTitle.textContent = contract.boss;
      vicNote.classList.add('hidden');
      btnNextStage.textContent = 'FREE REMATCH';
    } else {
      const challenge = crossingById(nextAfterBoss(save, snap.stageId) ?? 0);
      if (challenge) btnNextStage.textContent = 'PLAY CROSSING';
      const rematch = CONTRACTS.find(c => c.stage === snap.stageId);
      if (challenge || rematch) {
        vicNote.classList.remove('hidden');
        vicNote.textContent = [
          challenge && 'Cross ' + challenge.name + ' for the ' + challenge.prize.label + ' chest.',
          rematch && rematch.boss + ' contract is open in Worlds.',
        ].filter(Boolean).join('\n');
      }
      if (snap.uniformReward) {
        const existing = vicNote.textContent ? vicNote.textContent + '\n' : '';
        vicNote.classList.remove('hidden');
        vicNote.textContent = existing + UNIFORMS[snap.uniformReward].name + ' unlocked! Equip it in Customize squad.';
      }
      if (snap.greed.won) {
        const existing = vicNote.textContent ? vicNote.textContent + '\n' : '';
        vicNote.classList.remove('hidden');
        vicNote.textContent = `${existing}Greed jackpot: ${snap.greed.won.toLocaleString('en-US')} G included.`;
      }
      if (snap.recruited) {
        const commander = commanderAtStage(snap.stageId)!;
        vicTag.textContent = 'COMMANDER RECRUITED';
        vicTitle.textContent = commander.name + ' joined your squad';
        vicNote.classList.remove('hidden');
        equip.disabled = save.selectedCommander === commander.id;
        equip.textContent = equip.disabled ? commander.name + ' equipped' : 'Equip ' + commander.name;
      }
    }
  }

  if (snap.phase === 'defeat') {
    const gateSummary = document.getElementById('def-gate-summary')!;
    const summary = snap.trial ? `${snap.trial.recruits} gates caught · ${snap.trial.missed} missed` : snap.defeat?.headline;
    gateSummary.classList.toggle('hidden', !summary);
    gateSummary.textContent = summary ?? '';
    if (prevPhase !== 'defeat') renderDefeatStep(snap, !!crossing || gateTrial);
    renderReach(snap.reach);
    // The bar already says how far it went
    document.getElementById('def-progress-box')!.classList.toggle('hidden', !!snap.reach);
    document.getElementById('def-progress-label')!.textContent = gateTrial ? 'RIGHT LOCK' : 'PROGRESS';
    defProgress.textContent = snap.trial ? Math.round(snap.trial.progress * 100) + '%'
      : snap.isEndless
      ? `${snap.distanceMeters}m`
      : `${Math.round(snap.progress * 100)}%`;
    defKills.textContent = String(snap.kills);
    defCoins.parentElement!.classList.toggle('hidden', !!crossing || gateTrial);
    defCoins.textContent = `+${snap.runCoins}`;
  }
}

// v2: every menu button gets a soft click (Kenney Interface Sounds, CC0). Start buttons confirm,
// close / back buttons step back, and switches toggle. Combat buttons keep their own sounds.
document.addEventListener('click', event => {
  const button = (event.target as Element | null)?.closest?.('button');
  if (!button || button.disabled) return;
  const id = button.id;
  if (id === 'btn-ultimate' || id === 'btn-mute' || id === 'btn-pause-mute' || id === 'btn-title-mute') return;
  const label = `${id} ${button.className}`.toLowerCase();
  if (/btn-play|market-play|endless-quick|btn-resume|claim|restart|start/.test(label)) sound.playUi('confirm');
  else if (/close|quit|back|dismiss|cancel|prev/.test(label)) sound.playUi('back');
  else if (button.getAttribute('aria-pressed') !== null || /toggle|switch|settings-music/.test(label)) sound.playUi('toggle');
  else sound.playUi('click');
}, { capture: true });

// v2: the title screen builds a bridge immediately, so let the surface photos arrive first.
await Promise.all([detailTexturesReady(), preloadModels()]);
const leaderboard = createLeaderboard(save);
const ghostRaces = createGhostRaces(() => {
  engine.startGame(99, 'daily');
  showDragHintBriefly();
});
const engine = new BridgeGameEngine(canvasHost, save, handleHud, spawnPopup, playFx);
telemetry.setEnabled(save.shareDiagnostics !== false);
telemetry.sessionStart(engine.glContext(), () => engine.renderStats());
const appearance = createAppearance(save, (uniform, trophy, trail) => {
  save.equippedTrail = trail;
  save.equippedUniform = uniform;
  save.equippedTrophy = trophy;
  writeSave(save);
  engine.setSave(save);
  renderHome();
}, () => {
  engine.setSave(save);
  refreshControls();
  renderHome();
});
watchSave(save, () => {
  refreshControls();
  appearance.refresh();
  engine.setSave(save);
  if (lastSnap?.phase === 'title') renderHome();
});
renderHome();

if (HAS_MOUSE) dragHint.children[1].textContent = 'Move the mouse to steer';
bindMenuKeys({
  phase: () => lastSnap?.phase,
  pause: paused => engine.setPaused(paused),
  mute: toggleMute,
});

function showDragHintBriefly(): void {
  window.clearTimeout(hintTimeout);
  if (lastSnap?.isTutorial || lastSnap?.phase !== 'playing') {
    dragHint.classList.add('hidden');
    return;
  }
  dragHint.classList.remove('hidden');
  hintTimeout = window.setTimeout(() => {
    dragHint.classList.add('hidden');
  }, 2400);
}

document.getElementById('home-commander')!.addEventListener('click', () => {
  if (!save.selectedCommander) return;
  viewedCommander = save.selectedCommander;
  setActiveTab('market');
  setActiveMarketTab('commanders');
});

// Bottom Navigation
navPlay.addEventListener('click', () => setActiveTab('play'));
navMarket.addEventListener('click', () => setActiveTab('market'));
navWorlds.addEventListener('click', () => setActiveTab('worlds'));

// Market Sub-Tabs
mtabCommanders.addEventListener('click', () => setActiveMarketTab('commanders'));
mtabSquad.addEventListener('click', () => setActiveMarketTab('squad'));
mtabWeapons.addEventListener('click', () => setActiveMarketTab('weapons'));

// Place each crossing directly between its world boss and the next world in the stepper.
function nextPickerStage(): number | undefined {
  if (isHoliday(save.selectedStage)) return nextHolidayStage(save.selectedStage) ?? undefined;
  const crossing = crossingById(save.selectedStage);
  const after = crossingAfter(save.selectedStage);
  if (after && canCross(save, after)) return after.id;
  const next = crossing ? beyondCrossing(crossing) : save.selectedStage + 1;
  if (next === 99 && crossing && hasAmmo(save, crossing.prize.ammo)) return next;
  return next <= save.unlockedStage ? next : undefined;
}
btnStagePrev.addEventListener('click', () => {
  const selected = save.selectedStage;
  const crossing = crossingById(selected);
  if (isHoliday(selected)) selectStage(HOLIDAY_STAGE_IDS[Math.max(0, HOLIDAY_STAGE_IDS.indexOf(selected) - 1)]);
  else if (crossing) selectStage(crossing.prize.world * STAGES_PER_WORLD);
  else if (selected === 99) {
    const last = CROSSINGS[CROSSINGS.length - 1];
    selectStage(canCross(save, last) ? last.id : Math.min(save.unlockedStage, STAGES.length));
  }
  else if (selected > 1) selectStage(crossingAfter(selected - 1)?.id ?? selected - 1);
});
btnStageNext.addEventListener('click', () => {
  const next = nextPickerStage();
  if (next) selectStage(next);
});

btnStageOpenWorlds.addEventListener('click', () => setActiveTab('worlds'));
const campaignStage = (): number => Math.min(save.unlockedStage, STAGES.length);
holidayPromo.addEventListener('click', () => {
  if (isHoliday(save.selectedStage)) selectStage(campaignStage());
  else openHoliday();
});
worldHoliday.addEventListener('click', openHoliday);

// Launchers
const endlessDialog = document.querySelector<HTMLDialogElement>('#endless-launch')!;
function openEndless(): void {
  const day = endlessDay();
  const best = save.dailyEndlessBest;
  const dailyDetail = document.getElementById('endless-daily-detail')!;
  const date = new Date(day + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  dailyDetail.textContent = `${date} PT · ${best?.day === day ? 'Best ' + best.metres + 'm' : 'Shared layout'}`;
  leaderboard.showModes();
  ghostRaces.renderPicker();
  endlessDialog.showModal();
}
for (const mode of ['classic', 'daily'] satisfies EndlessMode[]) {
  document.getElementById('endless-' + mode)!.addEventListener('click', () => {
    endlessDialog.close();
    engine.startGame(99, mode);
    showDragHintBriefly();
  });
}
function playSelectedMission(): void {
  const step = recruitStep(save);
  if (step === 'training') return startTutorial();
  if (step === 'purchase') return openSquadMarket();
  if (save.selectedStage === 99) {
    openEndless();
    return;
  }
  engine.startGame(save.selectedStage);
  showDragHintBriefly();
}
btnPlay.addEventListener('click', playSelectedMission);
btnMarketPlay.addEventListener('click', playSelectedMission);

btnEndlessQuick.addEventListener('click', openEndless);


const startTutorial = () => {
  overlaySettings.classList.add('hidden');
  engine.startGame(TUTORIAL_STAGE_ID);
  showDragHintBriefly();
};

btnSettingsTutorial.addEventListener('click', startTutorial);
const prototypeDialog = document.querySelector<HTMLDialogElement>('#prototype-levels')!;
const btnPrototypeLevels = document.getElementById('btn-prototype-levels')!;
btnPrototypeLevels.addEventListener('click', () => prototypeDialog.showModal());
document.getElementById('btn-linked-gates')!.addEventListener('click', () => {
  prototypeDialog.close();
  overlaySettings.classList.add('hidden');
  engine.startGame(LINKED_GATE_TRIAL.id);
});

// Install Guide & Settings
let installFromSettings = false;
const openInstallModal = () => {
  installFromSettings = !overlaySettings.classList.contains('hidden');
  overlaySettings.classList.add('hidden');
  overlayInstall.classList.remove('hidden');
};

btnInstallOpen.addEventListener('click', () => {
  void triggerInstallOrShowGuide(openInstallModal);
});

btnInstallDismiss.addEventListener('click', () => {
  dismissInstallChip();
  installChip.classList.add('hidden');
});

btnSettingsInstall.addEventListener('click', () => {
  void triggerInstallOrShowGuide(openInstallModal);
});

btnCloseInstall.addEventListener('click', () => {
  overlayInstall.classList.add('hidden');
  if (installFromSettings) {
    overlaySettings.classList.remove('hidden');
    btnSettingsInstall.focus();
  } else {
    btnInstallOpen.focus();
  }
});

const build = import.meta.env.VITE_GAME_BUILD || 'local';
document.getElementById('game-build')!.textContent = build;
function openSettings(): void {
  void checkPublishedBuild(build, document.getElementById('build-status')!).then(async publishedUpdate => {
    const reportPublishedUpdate = await gameUpdates;
    reportPublishedUpdate?.(publishedUpdate);
  });
  sound.unlock();
  overlaySettings.classList.remove('hidden');
}
btnSettings.addEventListener('click', openSettings);

btnCloseSettings.addEventListener('click', () => {
  overlaySettings.classList.add('hidden');
});

const returnUrl = new URL(location.href);
if (returnUrl.searchParams.has('prototypes')) {
  returnUrl.searchParams.delete('prototypes');
  history.replaceState(history.state, '', returnUrl);
  openSettings();
  btnPrototypeLevels.focus();
  prototypeDialog.showModal();
}

// Save slots: three separate campaigns. Switching reloads so every system reads the new save.
const overlaySlots = document.getElementById('overlay-slots')!;
const slotList = document.getElementById('slot-list')!;
const btnSaveSlots = document.getElementById('btn-save-slots')!;
const btnCloseSlots = document.getElementById('btn-close-slots')!;
btnCloseSlots.innerHTML = SVG.close;
document.getElementById('active-slot-label')!.textContent = `SLOT ${activeSlot()}`;
document.getElementById('reset-slot-label')!.textContent = `Slot ${activeSlot()}`;

function renderSlots(): void {
  slotList.replaceChildren(...slotSummaries().map(info => {
    const card = document.createElement('button');
    const isActive = info.slot === activeSlot();
    card.className = 'slot-card' + (isActive ? ' active' : '');
    card.dataset.slot = String(info.slot);
    const detail = info.empty
      ? 'Empty: start a fresh campaign'
      : `Stage ${Math.min(info.stage, STAGES.length)} · ${info.gold.toLocaleString()} gold · ${info.stars} ★`;
    const action = isActive ? 'PLAYING' : info.empty ? 'NEW' : 'LOAD';
    card.innerHTML = `<span><strong>SLOT ${info.slot}</strong><small></small></span><span class="slot-action">${action}</span>`;
    card.querySelector('small')!.textContent = detail;
    if (isActive) card.setAttribute('aria-current', 'true');
    card.setAttribute('aria-label', `Slot ${info.slot}, ${detail}${isActive ? ', playing now' : ''}`);
    return card;
  }));
}

btnSaveSlots.addEventListener('click', () => {
  sound.unlock();
  renderSlots();
  overlaySettings.classList.add('hidden');
  overlaySlots.classList.remove('hidden');
});
btnCloseSlots.addEventListener('click', () => {
  overlaySlots.classList.add('hidden');
  overlaySettings.classList.remove('hidden');
  btnSaveSlots.focus();
});
slotList.addEventListener('click', event => {
  const card = (event.target as HTMLElement).closest<HTMLButtonElement>('.slot-card');
  const slot = Number(card?.dataset.slot) as SaveSlot;
  if (!card || !slot || slot === activeSlot()) return;
  sound.unlock();
  writeSave(save);
  if (switchSlot(slot, save)) location.reload();
});

// Sound, Music, Chests & Reset
btnMute.addEventListener('click', toggleMute);
btnTitleMute.addEventListener('click', toggleMute);
btnSettingsMusic.addEventListener('click', toggleMusic);

btnClaimChest.addEventListener('click', () => {
  const chest = getNextUnclaimedChest(save);
  if (!chest || getTotalStars(save) < chest.stars) return;
  sound.unlock();
  save.gold += chest.gold;
  save.claimedStarChests = [...save.claimedStarChests, chest.stars];
  writeSave(save);
  sound.playAction('coins');
  engine.setSave(save);
  renderHome();
});

btnNewGame.addEventListener('click', () => {
  sound.unlock();
  overlaySettings.classList.add('hidden');
  overlayReset.classList.remove('hidden');
});

btnCancelReset.addEventListener('click', () => {
  overlayReset.classList.add('hidden');
  overlaySettings.classList.remove('hidden');
  btnNewGame.focus();
});

btnConfirmReset.addEventListener('click', () => {
  sound.unlock();
  resetSave(save.muted, save);
  ghostBook.forgetOwn();
  refreshControls();
  setActiveMarketTab('squad');
  viewedCommander = save.selectedCommander ?? 'vanguard';
  sound.setMusicMuted(Boolean(save.musicMuted));
  overlayReset.classList.add('hidden');
  selectedWorldId = 1;
  engine.setSave(save);
  engine.loadStage(1, false);
  setActiveTab('play');
  renderHome();
});

btnReroll.addEventListener('click', () => {
  sound.unlock();
  engine.rerollPerks();
  perkCardsEl.querySelector('button')?.focus({ preventScroll: true });
});

// In-Game Controls
btnUltimate.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  sound.unlock();
  engine.triggerUltimate();
});
btnUltimate.addEventListener('click', (e) => {
  if (e.detail === 0) engine.triggerUltimate();
});

for (const id of ['btn-settings-wiki', 'btn-pause-wiki']) {
  const button = document.getElementById(id)!;
  button.addEventListener('click', () => openWiki(lastSnap, button));
}
btnPause.addEventListener('click', () => engine.setPaused(true));
btnPauseMute.addEventListener('click', toggleMute);
btnResume.addEventListener('click', () => engine.setPaused(false));
overlayPause.addEventListener('cancel', event => {
  event.preventDefault();
  engine.setPaused(false);
});

function confirmAction(title: string, detail: string, accept: string): Promise<boolean> {
  const dialog = document.querySelector<HTMLDialogElement>('#confirm-action')!;
  if (dialog.open) return Promise.resolve(false);
  document.getElementById('confirm-title')!.textContent = title;
  document.getElementById('confirm-detail')!.textContent = detail;
  const acceptBtn = document.getElementById('confirm-accept')!;
  acceptBtn.textContent = accept;
  dialog.returnValue = 'cancel';
  return new Promise(resolve => {
    const onAccept = (event: Event) => {
      event.preventDefault();
      dialog.close('accept');
    };
    acceptBtn.addEventListener('click', onAccept);
    dialog.addEventListener('close', () => {
      acceptBtn.removeEventListener('click', onAccept);
      resolve(dialog.returnValue === 'accept');
    }, {once: true});
    dialog.showModal();
  });
}

btnRestartPause.addEventListener('click', async () => {
  if (!await confirmAction('Restart this run?', 'You’ll lose this run’s progress.', 'Restart')) return;
  engine.restartStage();
  showDragHintBriefly();
});

btnQuitPause.addEventListener('click', async () => {
  const endless = lastSnap?.isEndless;
  const gold = engine.campaignRetreatGold;
  const detail = endless
    ? 'Keep your gold and distance record. This wave ends here.'
    : gold > 0
      ? `Keep ${gold.toLocaleString()} G (50% after distance pay). Stage progress resets.`
      : 'This round will start over.';
  if (!await confirmAction(endless ? 'End this run?' : 'Return home?', detail, endless ? 'End run' : 'Home')) return;
  if (endless) {
    engine.retireEndlessRun();
    void leaderboard.syncBests();
  } else {
    engine.retreatToTitle();
  }
});

document.getElementById('equip-prize')!.onclick = () => {
  if (lastSnap?.recruited && save.unlockedCommanders.includes(lastSnap.recruited)) {
    save.selectedCommander = lastSnap.recruited;
    writeSave(save);
    engine.setSave(save);
    sound.playAction('equip');
  }
};

function visitMarketAfterRun(): void {
  engine.returnToTitle();
  openSquadMarket();
}
btnVictoryMarket.addEventListener('click', visitMarketAfterRun);

btnNextStage.addEventListener('click', () => {
  if (lastSnap?.stageId === LINKED_GATE_TRIAL.id || CONTRACTS.some(c => c.id === lastSnap?.stageId)) {
    engine.restartStage();
    return;
  }
  const completed = lastSnap?.stageId ?? 0;
  if (isHoliday(completed) && !nextHolidayStage(completed)) {
    save.selectedStage = campaignStage();
    writeSave(save);
    engine.returnToTitle();
    return;
  }
  const crossing = crossingById(completed);
  const nextId = nextHolidayStage(completed) ?? (crossing ? beyondCrossing(crossing) : nextAfterBoss(save, completed)
    ?? (lastSnap?.isTutorial ? 1 : completed < STAGES.length ? completed + 1 : 99));
  save.selectedStage = nextId;
  writeSave(save);
  if (nextId === 99) {
    openEndless();
    return;
  }
  engine.startGame(nextId);
  showDragHintBriefly();
});

btnVictoryCamp.addEventListener('click', () => engine.returnToTitle());
btnDefeatCamp.addEventListener('click', () => engine.returnToTitle());

btnRetry.addEventListener('click', () => {
  engine.restartStage();
  showDragHintBriefly();
});
