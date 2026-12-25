import '@fontsource-variable/nunito';
import '@fontsource-variable/rubik';
import './style.css';

import { VOICE_CLIPS, VoiceService, type VoiceClip } from './audio/voice';
import { DangerEngine } from './game/engine';
import {
  SETTINGS_FIELDS,
  loadSettings,
  saveSettings,
  validateSettings,
} from './game/settings';
import {
  TIMING,
  type GameSettings,
  type GameStatus,
  type HazardKind,
  type SettingsErrors,
  type SettingsField,
  type Snapshot,
} from './game/types';
import {
  BOTH_CLEARED_LEAD,
  BOTH_HEADLINE,
  HAZARD_COPY,
  intervalPhrase,
  pluralSeconds,
} from './ui/copy';
import { brandMark, stopIcon, waveBars } from './ui/icons';
import { sessionPanelMarkup, setupPanelMarkup } from './ui/panels';
import { renderStageHtml, stageViewKey } from './ui/stage';

// ───────────────────────────── DOM и состояние ─────────────────────────────

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Не найден элемент ${selector}`);
  return element;
}

function getStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

interface DebugEntry {
  type: string;
  at: number;
  [key: string]: unknown;
}

const debugLog: DebugEntry[] = [];
function logDebug(type: string, details: Record<string, unknown> = {}): void {
  debugLog.push({ type, at: performance.now(), ...details });
  if (debugLog.length > 600) debugLog.splice(0, debugLog.length - 600);
}

const app = requireElement<HTMLDivElement>('#app');
const topbar = requireElement<HTMLElement>('#topbar');
const stage = requireElement<HTMLElement>('#stage');
const setupPanel = requireElement<HTMLElement>('#setupPanel');
const sessionPanel = requireElement<HTMLElement>('#sessionPanel');
const liveRegion = requireElement<HTMLElement>('#liveRegion');
const themeColorMeta = document.querySelector<HTMLMetaElement>('#themeColor');

const storage = getStorage();
let uiSettings: GameSettings = loadSettings(storage);
let currentErrors: SettingsErrors = {};
let starting = false;
let voiceBusy = false;
let testVoiceActive = false;
let wakeLock: WakeLockSentinel | null = null;
let lastStageKey = '';
let lastVoicePillText = '';
let lastThemeTone = '';
let setupStatusMessage = '';

// ───────────────────────────── Звук и движок ─────────────────────────────

const voice = new VoiceService({
  baseUrl: import.meta.env.BASE_URL,
  onSpeakingChange: (speaking) => handleVoiceSpeaking(speaking),
});

const engine = new DangerEngine(
  {},
  {
    onSignalStart: () => handleSignalStart(),
    onSignalStop: () => handleSignalStop(),
    onWarning: (kind, extra) => handleWarning(kind, extra),
    onDangerStarted: (kind) => handleDangerStarted(kind),
    onHazardJoined: (kind, addedMs) => handleHazardJoined(kind, addedMs),
    onDangerReminder: () => handleDangerReminder(),
    onCleared: (kinds) => handleCleared(kinds),
    onStopped: () => handleStopped(),
  },
);

function cue(clip: VoiceClip): void {
  logDebug('voice-cue', { clip, text: VOICE_CLIPS[clip].text });
  void voice.play(clip);
}

function announce(text: string): void {
  logDebug('announce', { text });
  liveRegion.textContent = text;
}

// ───────────────────────────── Голосовые события ─────────────────────────────

function handleSignalStart(): void {
  logDebug('signal-start');
  voice.startSignal();
}

function handleSignalStop(): void {
  logDebug('signal-stop');
  voice.stopSignal();
}

function handleWarning(kind: HazardKind, extra: boolean): void {
  const copy = HAZARD_COPY[kind];
  cue(kind === 'lava' ? 'lava-warning' : 'rocks-warning');
  announce(
    `${extra ? 'Новое испытание! ' : 'Внимание! '}${copy.title} ${copy.warningInstruction}`,
  );
}

function handleDangerStarted(kind: HazardKind): void {
  cue('danger');
  const copy = HAZARD_COPY[kind];
  announce(`Опасность! ${copy.activeKicker} ${copy.activeInstruction}`);
}

function handleHazardJoined(kind: HazardKind, addedMs: number): void {
  const copy = HAZARD_COPY[kind];
  const seconds = Math.max(0, Math.round(addedMs / 1000));
  cue('danger');
  announce(
    `Опасность! ${BOTH_HEADLINE} ${copy.name}. Добавлено ${seconds} ${pluralSeconds(seconds)}. Теперь отбой прозвучит для обеих опасностей сразу.`,
  );
}

function handleDangerReminder(): void {
  cue('danger');
}

function handleCleared(kinds: HazardKind[]): void {
  let clip: VoiceClip;
  let lead: string;

  if (kinds.length >= 2) {
    clip = 'clear-both';
    lead = BOTH_CLEARED_LEAD;
  } else {
    const kind = kinds[0] ?? 'lava';
    clip = kind === 'lava' ? 'clear-lava' : 'clear-rocks';
    lead = HAZARD_COPY[kind].clearedLead;
  }

  cue(clip);
  announce(`Опасность миновала! ${lead}`);
}

function handleStopped(): void {
  logDebug('stopped');
  testVoiceActive = false;
  voice.stopAll();
  releaseWakeLock();
  announce('Игра остановлена. Можно продолжать свои дела.');
  if (voice.isLoaded) {
    setSetupVoiceStatus('Голос Алисы готов. Можно начинать снова.', 'ok');
  }
}

function handleVoiceSpeaking(speaking: boolean): void {
  refreshVoicePill();

  if (engine.isRunning() || starting) return;

  if (speaking) {
    testVoiceActive = true;
    setSetupVoiceStatus('Алиса говорит…', 'speaking');
  } else if (testVoiceActive) {
    testVoiceActive = false;
    setSetupVoiceStatus('Голос Алисы готов. Проверьте громкость.', 'ok');
  }
}

// ───────────────────────────── Верхняя панель ─────────────────────────────

function renderHeader(): void {
  topbar.innerHTML = `
    <div class="topbar__inner">
      <div class="brand">
        <span class="brand__mark">${brandMark()}</span>
        <span class="brand__text">
          <span class="brand__name">Пол — это лава!</span>
          <span class="brand__sub">голосовая игра</span>
        </span>
      </div>
      <div class="topbar__actions">
        <div class="voice-pill" id="voicePill" data-speaking="false" aria-hidden="true">
          ${waveBars()}
          <span id="voicePillText">Голос Алисы</span>
        </div>
        <button id="headerStopButton" class="btn btn--stop" type="button" data-action="stop" aria-label="Завершить игру" hidden>
          ${stopIcon()}<span>Завершить</span>
        </button>
      </div>
    </div>`;
}

function refreshVoicePill(): void {
  const pill = document.querySelector<HTMLElement>('#voicePill');
  const text = document.querySelector<HTMLElement>('#voicePillText');
  if (!pill || !text) return;

  let label = 'Голос Алисы';
  if (voice.speaking) label = 'Алиса говорит';
  else if (voiceBusy) label = 'Готовим звук…';
  else if (voice.isLoaded) label = 'Голос Алисы готов';

  if (label === lastVoicePillText) return;
  lastVoicePillText = label;
  pill.dataset.speaking = String(voice.speaking);
  pill.dataset.busy = String(!voice.speaking && voiceBusy);
  text.textContent = label;
}

// ───────────────────────────── Настройки ─────────────────────────────

function inputForField(field: SettingsField): HTMLInputElement | null {
  return setupPanel.querySelector<HTMLInputElement>(`[data-setting="${field}"]`);
}

function readFormSettings(): GameSettings {
  const read = (field: SettingsField): number => {
    const input = inputForField(field);
    return input ? input.valueAsNumber : Number.NaN;
  };

  return {
    intervalMinSec: read('intervalMinSec'),
    intervalMaxSec: read('intervalMaxSec'),
    lavaDurationSec: read('lavaDurationSec'),
    rocksDurationSec: read('rocksDurationSec'),
    overlapChancePercent: read('overlapChancePercent'),
  };
}

function applyFormErrors(errors: SettingsErrors): void {
  currentErrors = errors;

  for (const field of SETTINGS_FIELDS) {
    const input = inputForField(field);
    const error = setupPanel.querySelector<HTMLElement>(`[data-error-for="${field}"]`);
    const message = errors[field];

    if (error) {
      error.hidden = !message;
      error.textContent = message ?? '';
    }

    if (input) {
      if (message) {
        input.setAttribute('aria-invalid', 'true');
        input.closest('.number-input')?.classList.add('is-invalid');
      } else {
        input.removeAttribute('aria-invalid');
        input.closest('.number-input')?.classList.remove('is-invalid');
      }
    }
  }

  const hasErrors = Object.keys(errors).length > 0;
  const formError = document.querySelector<HTMLElement>('#formError');
  if (formError) formError.hidden = !hasErrors;

  const startButton = document.querySelector<HTMLButtonElement>('#startButton');
  if (startButton && !starting) startButton.disabled = hasErrors;
}

function hideStartError(): void {
  const error = document.querySelector<HTMLElement>('#startError');
  if (!error) return;
  error.hidden = true;
  error.textContent = '';
}

function showStartError(message: string): void {
  const error = document.querySelector<HTMLElement>('#startError');
  if (!error) return;
  error.hidden = false;
  error.textContent = message;
}

function firstInvalidField(errors: SettingsErrors): SettingsField | null {
  return SETTINGS_FIELDS.find((field) => Boolean(errors[field])) ?? null;
}

function syncStoppedHint(): void {
  const hint = document.querySelector<HTMLElement>('#firstHazardHint');
  if (!hint) return;
  hint.textContent = `Первая опасность — не сразу, а через ${intervalPhrase(uiSettings.intervalMinSec, uiSettings.intervalMaxSec)}. Включите звук.`;
}

function handleSettingsInput(input: HTMLInputElement): void {
  if (input.dataset.setting === 'overlapChancePercent') {
    const output = document.querySelector<HTMLOutputElement>('#overlapOutput');
    if (output) output.textContent = `${input.value}%`;
    input.style.setProperty('--range-progress', `${input.value}%`);
  }

  const candidate = readFormSettings();
  const errors = validateSettings(candidate);
  applyFormErrors(errors);
  hideStartError();

  if (Object.keys(errors).length === 0) {
    uiSettings = candidate;
    saveSettings(storage, uiSettings);
    syncStoppedHint();
  }
}

function setFormDisabled(disabled: boolean): void {
  setupPanel
    .querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, button')
    .forEach((control) => {
      control.disabled = disabled;
    });
}

function setStartLoading(loading: boolean): void {
  const button = document.querySelector<HTMLButtonElement>('#startButton');
  if (!button) return;
  button.classList.toggle('is-loading', loading);
  button.disabled = loading || Object.keys(currentErrors).length > 0;
  button.setAttribute('aria-busy', loading ? 'true' : 'false');
  const label = button.querySelector<HTMLElement>('.btn__label');
  if (label) label.textContent = loading ? 'Готовим звук…' : 'Начать игру';
}

function setSetupVoiceStatus(message: string, tone: 'idle' | 'loading' | 'speaking' | 'ok' | 'error'): void {
  const status = document.querySelector<HTMLElement>('#setupVoiceStatus');
  if (!status) return;
  setupStatusMessage = message;
  status.textContent = message;
  status.dataset.tone = tone;
}

// ───────────────────────────── Запуск и остановка ─────────────────────────────

async function startGame(): Promise<void> {
  if (starting || engine.isRunning()) return;

  const candidate = readFormSettings();
  const errors = validateSettings(candidate);
  applyFormErrors(errors);

  const invalid = firstInvalidField(errors);
  if (invalid) {
    inputForField(invalid)?.focus();
    return;
  }

  uiSettings = candidate;
  saveSettings(storage, uiSettings);

  starting = true;
  voiceBusy = true;
  hideStartError();
  setFormDisabled(true);
  setStartLoading(true);
  refreshVoicePill();
  setSetupVoiceStatus('Загружаем голос и сигнал…', 'loading');
  logDebug('start-requested');

  try {
    await voice.unlockAndLoad();
    if (!starting) return;

    renderSessionPanel(uiSettings);
    engine.start(uiSettings);
    logDebug('started', { settings: uiSettings });
    setSetupVoiceStatus('Голос Алисы готов.', 'ok');
    announce('Игра началась. Первая опасность начнётся не сразу.');
    void acquireWakeLock();
  } catch (error) {
    logDebug('start-failed', { message: String(error) });
    showStartError(
      'Не получилось включить голос и сигнал. Проверьте, что звук устройства включён, и попробуйте ещё раз.',
    );
    setSetupVoiceStatus('Не удалось загрузить звук. Попробуйте ещё раз.', 'error');
  } finally {
    starting = false;
    voiceBusy = false;
    setFormDisabled(false);
    setStartLoading(false);
    refreshVoicePill();
    renderAll();
  }
}

async function handleTestVoice(): Promise<void> {
  if (starting || voiceBusy || engine.isRunning()) return;

  voiceBusy = true;
  refreshVoicePill();
  setSetupVoiceStatus('Загружаем голос Алисы…', 'loading');

  try {
    await voice.unlockAndLoad();
    voiceBusy = false;
    refreshVoicePill();
    testVoiceActive = true;
    setSetupVoiceStatus('Алиса говорит…', 'speaking');
    cue('lava-warning');
  } catch (error) {
    voiceBusy = false;
    logDebug('voice-test-failed', { message: String(error) });
    setSetupVoiceStatus(
      'Не удалось включить голос. Проверьте громкость и попробуйте ещё раз.',
      'error',
    );
  } finally {
    voiceBusy = false;
    refreshVoicePill();
  }
}

function stopGame(): void {
  if (!engine.isRunning()) return;
  engine.stop();
  renderAll();
  window.setTimeout(() => {
    if (!engine.isRunning()) syncStoppedHint();
  }, 0);
}

// ───────────────────────────── Wake Lock ─────────────────────────────

function updateWakeNote(): void {
  const note = document.querySelector<HTMLElement>('#wakeNote');
  if (note) note.hidden = wakeLock === null;
}

async function acquireWakeLock(): Promise<void> {
  if (wakeLock || !engine.isRunning()) return;
  if (!('wakeLock' in navigator)) return;

  try {
    const sentinel = await navigator.wakeLock.request('screen');
    if (!engine.isRunning()) {
      await sentinel.release().catch(() => undefined);
      return;
    }
    wakeLock = sentinel;
    sentinel.addEventListener('release', () => {
      if (wakeLock === sentinel) {
        wakeLock = null;
        updateWakeNote();
      }
    });
    logDebug('wake-lock', { acquired: true });
  } catch (error) {
    logDebug('wake-lock-failed', { message: String(error) });
  }
  updateWakeNote();
}

function releaseWakeLock(): void {
  const sentinel = wakeLock;
  wakeLock = null;
  if (sentinel) void sentinel.release().catch(() => undefined);
  updateWakeNote();
}

// ───────────────────────────── Отрисовка ─────────────────────────────

function renderSessionPanel(settings: GameSettings): void {
  sessionPanel.innerHTML = sessionPanelMarkup(settings);
  updateWakeNote();
}

function setTone(tone: 'safe' | 'danger'): void {
  if (app.dataset.tone !== tone) app.dataset.tone = tone;
  if (lastThemeTone === tone) return;
  lastThemeTone = tone;
  themeColorMeta?.setAttribute('content', tone === 'danger' ? '#c62828' : '#43cb95');
}

function countdownParts(
  endsAt: number | undefined,
  now: number,
): { seconds: number; ratio: number } {
  const remaining = Math.max(0, (endsAt ?? now) - now);
  return {
    seconds: Math.min(5, Math.max(1, Math.ceil(remaining / 1000))),
    ratio: Math.min(1, Math.max(0, remaining / TIMING.countdownMs)),
  };
}

function updateCountdowns(seconds: number, ratio: number): void {
  stage.querySelectorAll<HTMLElement>('[data-countdown-number]').forEach((element) => {
    const value = String(seconds);
    if (element.textContent !== value) element.textContent = value;
  });
  stage.querySelectorAll<HTMLElement>('[data-countdown-unit]').forEach((element) => {
    const value = pluralSeconds(seconds);
    if (element.textContent !== value) element.textContent = value;
  });
  stage.querySelectorAll<SVGCircleElement>('[data-countdown-ring]').forEach((ring) => {
    ring.style.strokeDashoffset = (100 * (1 - ratio)).toFixed(2);
  });

  const dial = stage.querySelector<HTMLElement>('.countdown-dial');
  if (dial && dial.dataset.seconds !== String(seconds)) {
    dial.dataset.seconds = String(seconds);
    dial.setAttribute('aria-label', `Осталось ${seconds} ${pluralSeconds(seconds)}`);
  }
}

function updateDangerTimer(snapshot: Snapshot, now: number): void {
  const endsAt = snapshot.endsAt;
  if (endsAt === null) return;

  const remaining = Math.max(0, endsAt - now);
  const seconds = Math.max(0, Math.ceil(remaining / 1000));

  const number = stage.querySelector<HTMLElement>('[data-timer-number]');
  const unit = stage.querySelector<HTMLElement>('[data-timer-unit]');
  const bar = stage.querySelector<HTMLElement>('[data-timer-bar]');

  if (number && number.textContent !== String(seconds)) number.textContent = String(seconds);
  if (unit) {
    const value = pluralSeconds(seconds);
    if (unit.textContent !== value) unit.textContent = value;
  }

  if (bar && snapshot.settings) {
    const settings = snapshot.settings;
    const total = snapshot.hazards
      .filter((hazard) => hazard.state === 'active')
      .reduce(
        (sum, hazard) =>
          sum +
          (hazard.kind === 'lava' ? settings.lavaDurationSec : settings.rocksDurationSec) *
            1000,
        0,
      );
    const ratio = total > 0 ? Math.min(1, Math.max(0, remaining / total)) : 0;
    bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }

  const banner = stage.querySelector<HTMLElement>('[data-added-banner]');
  if (banner) {
    const added = snapshot.lastAdded;
    const visible =
      added !== null && now >= added.at && now - added.at < TIMING.addedBannerMs;
    if (banner.hidden === visible) banner.hidden = !visible;
  }
}

function updateStageDynamic(snapshot: Snapshot, now: number): void {
  if (snapshot.status === 'warning') {
    const pending = snapshot.hazards.find((hazard) => hazard.state === 'warning');
    const { seconds, ratio } = countdownParts(pending?.warningEndsAt, now);
    updateCountdowns(seconds, ratio);
    return;
  }

  if (snapshot.status === 'danger') {
    const pending = snapshot.hazards.find((hazard) => hazard.state === 'warning');
    if (pending && pending.warningEndsAt !== undefined) {
      const { seconds, ratio } = countdownParts(pending.warningEndsAt, now);
      updateCountdowns(seconds, ratio);
    }
    updateDangerTimer(snapshot, now);
  }
}

function renderAll(force = false): void {
  const now = performance.now();
  const snapshot = engine.getSnapshot(now);
  const status: GameStatus = snapshot.status;
  const tone: 'safe' | 'danger' =
    status === 'warning' || status === 'danger' ? 'danger' : 'safe';

  if (app.dataset.status !== status) app.dataset.status = status;
  setTone(tone);

  const running = status !== 'stopped';
  const stopButton = document.querySelector<HTMLButtonElement>('#headerStopButton');
  if (stopButton) stopButton.hidden = !running;

  setupPanel.hidden = running;
  sessionPanel.hidden = !running;

  const key = stageViewKey(snapshot, now, uiSettings);
  if (force || key !== lastStageKey) {
    stage.innerHTML = renderStageHtml(snapshot, now, uiSettings);
    stage.dataset.view = status;
    lastStageKey = key;
  }

  if (running) updateStageDynamic(snapshot, now);
}

// ───────────────────────────── События и запуск ─────────────────────────────

function exposeDebugApi(): void {
  if (!new URLSearchParams(window.location.search).has('debug')) return;
  const target = window as Window & { __lavaGame?: unknown };
  target.__lavaGame = {
    getState: () => ({
      snapshot: engine.getSnapshot(),
      now: performance.now(),
      log: debugLog.map((entry) => ({ ...entry })),
      voiceSpeaking: voice.speaking,
      voiceLoaded: voice.isLoaded,
      signalPlaying: voice.signalPlaying,
      starting,
    }),
  };
}

function handleDocumentClick(event: MouseEvent): void {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const button = target.closest<HTMLButtonElement>('[data-action]');
  if (!button || button.disabled) return;

  switch (button.dataset.action) {
    case 'start':
      void startGame();
      break;
    case 'stop':
      stopGame();
      break;
    case 'test-voice':
      void handleTestVoice();
      break;
    default:
      break;
  }
}

function init(): void {
  renderHeader();
  setupPanel.innerHTML = setupPanelMarkup(uiSettings);
  renderSessionPanel(uiSettings);
  exposeDebugApi();

  document.addEventListener('click', handleDocumentClick);

  setupPanel.addEventListener('input', (event) => {
    if (event.target instanceof HTMLInputElement) handleSettingsInput(event.target);
  });

  setupPanel.addEventListener('submit', (event) => {
    event.preventDefault();
    void startGame();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && engine.isRunning() && !wakeLock) {
      void acquireWakeLock();
    }
  });

  window.addEventListener('pagehide', () => {
    voice.stopAll();
    const sentinel = wakeLock;
    wakeLock = null;
    if (sentinel) void sentinel.release().catch(() => undefined);
  });

  refreshVoicePill();
  setSetupVoiceStatus(
    setupStatusMessage || 'Голос и сигнал включатся после нажатия «Начать игру».',
    'idle',
  );
  applyFormErrors(validateSettings(uiSettings));
  voice.prewarm();

  renderAll(true);
  const frame = (): void => {
    renderAll();
    window.requestAnimationFrame(frame);
  };
  window.requestAnimationFrame(frame);
}

init();
