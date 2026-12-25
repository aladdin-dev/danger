import { isValidSettings } from './settings';
import {
  TIMING,
  type EngineCallbacks,
  type EngineDeps,
  type GameSettings,
  type GameStatus,
  type HazardKind,
  type HazardView,
  type Snapshot,
} from './types';

interface ExtraHazard {
  kind: HazardKind;
  active: boolean;
  warningEndsAt: number;
  activatedAt?: number;
}

interface Wave {
  firstKind: HazardKind;
  phase: 'warning' | 'danger';
  warningEndsAt: number;
  activatedAt?: number;
  endsAt?: number;
  nextReminderAt?: number;
  /** Момент, когда к активной опасности присоединится вторая. */
  secondStartAt: number | null;
  pendingKind: HazardKind | null;
  extra: ExtraHazard | null;
}

const defaultDeps: EngineDeps = {
  now: () => performance.now(),
  setTimer: (callback, delayMs) =>
    globalThis.setTimeout(callback, Math.max(0, delayMs)) as unknown as number,
  clearTimer: (id) => globalThis.clearTimeout(id),
  random: Math.random,
};

function cloneSettings(settings: GameSettings): GameSettings {
  return { ...settings };
}

function clampUnit(value: number): number {
  return Math.min(Math.max(value, 0), 1 - Number.EPSILON);
}

/**
 * Чистая машина состояний игры. Не знает о DOM и звуке: обо всех событиях
 * сообщает через колбэки, а текущее состояние отдаёт через getSnapshot().
 *
 * Правила:
 *  - в спокойном состоянии следующая опасность наступает через случайное время
 *    из [intervalMinSec, intervalMaxSec]; первая — отсчитывается от старта;
 *  - за 2 секунды до предупреждения включается общий звуковой сигнал. Он один
 *    на всю тревогу (включая наложение) и выключается в момент отбоя;
 *  - после предупреждения длиной 5 секунд опасность активна ровно заданное время,
 *    а «Опасность!» звучит в начале и затем каждые 3 секунды;
 *  - иногда во время активной опасности добавляется вторая. Она тоже получает
 *    5-секундный отсчёт, а в момент своей активации добавляет свою длительность
 *    к общему таймеру. Обе опасности заканчиваются одновременно;
 *  - после отбоя отсчёт паузы до следующей опасности начинается заново.
 */
export class DangerEngine {
  private readonly deps: EngineDeps;
  private callbacks: EngineCallbacks;

  private running = false;
  private settings: GameSettings | null = null;
  private wave: Wave | null = null;
  private nextHazardAt: number | null = null;
  private signalActive = false;
  private lastAdded: Snapshot['lastAdded'] = null;
  private lastCleared: Snapshot['lastCleared'] = null;
  private sessionStartedAt: number | null = null;

  private timers: number[] = [];
  private generation = 0;

  constructor(deps: Partial<EngineDeps> = {}, callbacks: EngineCallbacks = {}) {
    this.deps = { ...defaultDeps, ...deps };
    this.callbacks = callbacks;
  }

  setCallbacks(callbacks: EngineCallbacks): void {
    this.callbacks = callbacks;
  }

  isRunning(): boolean {
    return this.running;
  }

  start(settings: GameSettings): void {
    if (this.running) {
      throw new Error('Игра уже запущена.');
    }
    if (!isValidSettings(settings)) {
      throw new Error('Настройки игры некорректны.');
    }

    const now = this.deps.now();
    this.cancelTimers();
    this.settings = cloneSettings(settings);
    this.running = true;
    this.wave = null;
    this.signalActive = false;
    this.lastAdded = null;
    this.lastCleared = null;
    this.sessionStartedAt = now;
    this.nextHazardAt = now + this.pickDelayMs(this.settings);
    this.scheduleAll();
  }

  stop(): void {
    if (!this.running) return;

    this.cancelTimers();
    const signalWasActive = this.signalActive;
    this.running = false;
    this.wave = null;
    this.nextHazardAt = null;
    this.signalActive = false;
    this.lastAdded = null;
    this.lastCleared = null;
    this.sessionStartedAt = null;
    if (signalWasActive) this.callbacks.onSignalStop?.();
    this.callbacks.onStopped?.();
  }

  getSnapshot(now: number = this.deps.now()): Snapshot {
    void now;
    const status: GameStatus = !this.running
      ? 'stopped'
      : !this.wave
        ? 'calm'
        : this.wave.phase === 'warning'
          ? 'warning'
          : 'danger';

    const hazards: HazardView[] = [];
    let endsAt: number | null = null;
    let nextReminderAt: number | null = null;

    if (this.wave) {
      const wave = this.wave;
      if (wave.phase === 'warning') {
        hazards.push({
          kind: wave.firstKind,
          state: 'warning',
          warningEndsAt: wave.warningEndsAt,
        });
      } else {
        endsAt = wave.endsAt ?? null;
        nextReminderAt = wave.nextReminderAt ?? null;
        hazards.push({
          kind: wave.firstKind,
          state: 'active',
          activatedAt: wave.activatedAt,
          added: false,
        });

        if (wave.extra) {
          if (wave.extra.active) {
            hazards.push({
              kind: wave.extra.kind,
              state: 'active',
              activatedAt: wave.extra.activatedAt,
              added: true,
              addedMs: this.settings
                ? this.durationMs(wave.extra.kind, this.settings)
                : undefined,
            });
          } else {
            hazards.push({
              kind: wave.extra.kind,
              state: 'warning',
              warningEndsAt: wave.extra.warningEndsAt,
              added: true,
            });
          }
        }
      }
    }

    return {
      status,
      settings: this.settings ? cloneSettings(this.settings) : null,
      nextHazardAt: status === 'calm' ? this.nextHazardAt : null,
      signalActive: this.signalActive,
      nextSignalAt:
        status === 'calm' && !this.signalActive && this.nextHazardAt !== null
          ? this.nextHazardAt - TIMING.signalLeadMs
          : null,
      nextReminderAt,
      endsAt,
      hazards,
      lastAdded: this.lastAdded,
      lastCleared: this.lastCleared,
      sessionStartedAt: this.sessionStartedAt,
    };
  }

  // ─────────────────────────── Таймеры ───────────────────────────

  private setTimer(delayMs: number, callback: () => void): void {
    const generation = this.generation;
    const id = this.deps.setTimer(
      () => {
        if (generation !== this.generation) return;
        callback();
      },
      Math.max(0, Math.ceil(delayMs)),
    );
    this.timers.push(id);
  }

  private cancelTimers(): void {
    this.generation += 1;
    const timers = this.timers;
    this.timers = [];
    for (const id of timers) this.deps.clearTimer(id);
  }

  /** Пересобирает все таймеры по текущему состоянию. */
  private scheduleAll(): void {
    this.cancelTimers();
    if (!this.running) return;

    const now = this.deps.now();

    if (!this.wave) {
      if (this.nextHazardAt !== null) {
        if (!this.signalActive) {
          const signalAt = this.nextHazardAt - TIMING.signalLeadMs;
          this.setTimer(signalAt - now, () => this.onSignalStart());
        }
        this.setTimer(this.nextHazardAt - now, () => this.onNextHazard());
      }
      return;
    }

    const wave = this.wave;

    if (wave.phase === 'warning') {
      this.setTimer(wave.warningEndsAt - now, () => this.onWarningEnd());
      return;
    }

    const endsAt = wave.endsAt!;

    if (wave.secondStartAt !== null) {
      this.setTimer(wave.secondStartAt - now, () => this.onExtraWarningStart());
    }

    if (wave.extra && !wave.extra.active) {
      this.setTimer(wave.extra.warningEndsAt - now, () => this.onExtraWarningEnd());
    }

    if (wave.nextReminderAt !== undefined && wave.nextReminderAt < endsAt) {
      this.setTimer(wave.nextReminderAt - now, () => this.onReminder());
    }

    this.setTimer(endsAt - now, () => this.onWaveEnd());
  }

  // ─────────────────────────── Переходы ───────────────────────────

  private onSignalStart(): void {
    if (!this.running || this.wave || this.signalActive || !this.settings) return;

    this.signalActive = true;
    this.callbacks.onSignalStart?.();
    this.scheduleAll();
  }

  private onNextHazard(): void {
    if (!this.running || this.wave || !this.settings) return;

    const now = this.deps.now();
    const kind: HazardKind = clampUnit(this.deps.random()) < 0.5 ? 'lava' : 'rocks';

    this.nextHazardAt = null;
    if (!this.signalActive) {
      // Страховка на случай, если таймер сигнала задержался или не успел
      // сработать раньше таймера предупреждения.
      this.signalActive = true;
      this.callbacks.onSignalStart?.();
    }
    this.lastCleared = null;
    this.lastAdded = null;
    this.wave = {
      firstKind: kind,
      phase: 'warning',
      warningEndsAt: now + TIMING.countdownMs,
      secondStartAt: null,
      pendingKind: null,
      extra: null,
    };

    this.callbacks.onWarning?.(kind, false);
    this.scheduleAll();
  }

  private onWarningEnd(): void {
    const wave = this.wave;
    const settings = this.settings;
    if (!this.running || !wave || !settings || wave.phase !== 'warning') return;

    const now = this.deps.now();
    const endsAt = now + this.durationMs(wave.firstKind, settings);

    wave.phase = 'danger';
    wave.activatedAt = now;
    wave.endsAt = endsAt;
    wave.nextReminderAt = now + TIMING.reminderMs;

    // Может ли во время этой опасности неожиданно появиться вторая?
    const other: HazardKind = wave.firstKind === 'lava' ? 'rocks' : 'lava';
    const otherDurationMs = this.durationMs(other, settings);
    const latestStart = endsAt - TIMING.countdownMs - TIMING.extraHazardGuardMs;
    const earliestStart = now + TIMING.extraHazardMinDelayMs;
    const wantsOverlap =
      settings.overlapChancePercent > 0 &&
      clampUnit(this.deps.random()) * 100 < settings.overlapChancePercent;

    wave.secondStartAt = null;
    wave.pendingKind = null;

    if (wantsOverlap && otherDurationMs > 0 && latestStart >= earliestStart) {
      const at = Math.round(
        earliestStart + clampUnit(this.deps.random()) * (latestStart - earliestStart),
      );
      wave.secondStartAt = at;
      wave.pendingKind = other;
    }

    this.callbacks.onDangerStarted?.(wave.firstKind);
    this.scheduleAll();
  }

  private onReminder(): void {
    const wave = this.wave;
    if (!this.running || !wave || wave.phase !== 'danger' || wave.endsAt === undefined) return;

    const now = this.deps.now();
    // Если таймер опоздал (например, вкладка была неактивна) и опасность уже
    // закончилась, лишний раз «Опасность!» не произносим.
    if (now >= wave.endsAt) return;

    this.callbacks.onDangerReminder?.();

    const previous = wave.nextReminderAt ?? now;
    let next = previous + TIMING.reminderMs;
    if (next <= now) next = now + TIMING.reminderMs;
    wave.nextReminderAt = next;
    this.scheduleAll();
  }

  private onExtraWarningStart(): void {
    const wave = this.wave;
    if (!this.running || !wave || wave.phase !== 'danger') return;

    const kind = wave.pendingKind;
    if (!kind) return;

    const now = this.deps.now();
    wave.secondStartAt = null;
    wave.extra = {
      kind,
      active: false,
      warningEndsAt: now + TIMING.countdownMs,
    };
    // Пока Алиса произносит предупреждение о новой опасности, не перебиваем
    // его напоминаниями «Опасность!». Сразу после обратного отсчёта голос
    // скажет «Опасность!» для обеих и продолжит трёхсекундный ритм.
    wave.nextReminderAt = undefined;

    this.callbacks.onWarning?.(kind, true);
    this.scheduleAll();
  }

  private onExtraWarningEnd(): void {
    const wave = this.wave;
    const settings = this.settings;
    if (!this.running || !wave || !wave.extra || wave.extra.active || !settings) return;
    if (wave.endsAt === undefined) return;

    const now = this.deps.now();
    const extra = wave.extra;
    const addedMs = this.durationMs(extra.kind, settings);

    extra.active = true;
    extra.activatedAt = now;
    // Вторая опасность добавляет свою длительность к общему таймеру. Первая
    // продолжается и заканчивается ровно тогда же, когда и вторая.
    wave.endsAt += addedMs;
    wave.nextReminderAt = now + TIMING.reminderMs;
    this.lastAdded = { kind: extra.kind, addedMs, at: now };

    this.callbacks.onHazardJoined?.(extra.kind, addedMs);
    this.scheduleAll();
  }

  private onWaveEnd(): void {
    const wave = this.wave;
    if (!this.running || !wave || wave.phase !== 'danger' || !this.settings) return;

    const now = this.deps.now();
    if (wave.endsAt !== undefined && now < wave.endsAt) {
      // Таймер сработал раньше срока (не должен, но защищаемся от округлений).
      this.scheduleAll();
      return;
    }

    const kinds: HazardKind[] = [wave.firstKind];
    if (wave.extra?.active) kinds.push(wave.extra.kind);

    const signalWasActive = this.signalActive;
    this.wave = null;
    this.signalActive = false;
    this.lastAdded = null;
    this.lastCleared = { kinds, at: now };
    this.nextHazardAt = now + this.pickDelayMs(this.settings);

    // Сначала замолкает сигнал, затем звучит голосовой отбой.
    if (signalWasActive) this.callbacks.onSignalStop?.();
    this.callbacks.onCleared?.(kinds);
    this.scheduleAll();
  }

  // ─────────────────────────── Помощники ───────────────────────────

  private durationMs(kind: HazardKind, settings: GameSettings): number {
    return (kind === 'lava' ? settings.lavaDurationSec : settings.rocksDurationSec) * 1000;
  }

  private pickDelayMs(settings: GameSettings): number {
    const min = settings.intervalMinSec * 1000;
    const max = settings.intervalMaxSec * 1000;
    return Math.round(min + clampUnit(this.deps.random()) * (max - min));
  }
}
