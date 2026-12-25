export const HAZARD_KINDS = ['lava', 'rocks'] as const;

export type HazardKind = (typeof HAZARD_KINDS)[number];

export type GameStatus = 'stopped' | 'calm' | 'warning' | 'danger';

export interface GameSettings {
  /** Нижняя граница случайной паузы до следующей опасности, секунды. */
  intervalMinSec: number;
  /** Верхняя граница случайной паузы до следующей опасности, секунды. */
  intervalMaxSec: number;
  /** Точная длительность опасности «Пол — это лава» после обратного отсчёта. */
  lavaDurationSec: number;
  /** Точная длительность опасности «С неба сыпятся камни» после обратного отсчёта. */
  rocksDurationSec: number;
  /** Вероятность того, что во время опасности добавится вторая, %. */
  overlapChancePercent: number;
}

export type SettingsField = keyof GameSettings;

export type SettingsErrors = Partial<Record<SettingsField, string>>;

export type HazardState = 'warning' | 'active';

export interface HazardView {
  kind: HazardKind;
  state: HazardState;
  /** Для состояния warning: когда закончится обратный отсчёт. */
  warningEndsAt?: number;
  /** Для состояния active: когда опасность стала активной. */
  activatedAt?: number;
  /** true, если опасность присоединилась к уже идущей тревоге. */
  added?: boolean;
  /** Сколько секунд она добавила к общей опасности (для added && active). */
  addedMs?: number;
}

export interface ClearedView {
  kinds: HazardKind[];
  at: number;
}

export interface Snapshot {
  status: GameStatus;
  settings: GameSettings | null;
  /** Когда наступит следующая опасность (только в спокойном состоянии). */
  nextHazardAt: number | null;
  /** Звучит ли сейчас общий звуковой сигнал (за 2 с до предупреждения и до отбоя). */
  signalActive: boolean;
  /** Когда включится сигнал перед следующей опасностью (если ещё не включён). */
  nextSignalAt: number | null;
  /** Ближайшее голосовое «Опасность!» (только в состоянии danger). */
  nextReminderAt: number | null;
  /** Общий дедлайн опасностей. Может увеличиться, когда присоединяется вторая. */
  endsAt: number | null;
  hazards: HazardView[];
  /** Последнее добавление времени; сбрасывается при завершении тревоги. */
  lastAdded: { kind: HazardKind; addedMs: number; at: number } | null;
  /** Чем закончилась последняя тревога; сбрасывается при следующей. */
  lastCleared: ClearedView | null;
  sessionStartedAt: number | null;
}

export interface EngineCallbacks {
  /** Сигнал включается за 2 секунды до первого предупреждения текущей волны. */
  onSignalStart?: () => void;
  /** Сигнал выключается в момент общего отбоя (или остановки игры). */
  onSignalStop?: () => void;
  onWarning?: (kind: HazardKind, extra: boolean) => void;
  onDangerStarted?: (kind: HazardKind) => void;
  onHazardJoined?: (kind: HazardKind, addedMs: number) => void;
  onDangerReminder?: () => void;
  onCleared?: (kinds: HazardKind[]) => void;
  onStopped?: () => void;
}

export interface EngineDeps {
  now: () => number;
  setTimer: (callback: () => void, delayMs: number) => number;
  clearTimer: (id: number) => void;
  random: () => number;
}

/** Постоянные правила игры, заданные сценарием. */
export const TIMING = {
  /** За сколько до предупреждения включается звуковой сигнал. */
  signalLeadMs: 2_000,
  /** «…через пять, четыре, три, два, один» */
  countdownMs: 5_000,
  /** «Опасность!» повторяется с этим интервалом. */
  reminderMs: 3_000,
  /** Минимальная задержка перед внезапным появлением второй опасности. */
  extraHazardMinDelayMs: 1_500,
  /** Небольшой запас, чтобы обратный отсчёт второй опасности успел закончиться. */
  extraHazardGuardMs: 250,
  /** Сколько показывать поздравление «Опасность миновала» после отбоя. */
  clearedBannerMs: 5_000,
  /** Сколько показывать сообщение о добавленных секундах. */
  addedBannerMs: 4_000,
} as const;

export const LIMITS = {
  intervalMinSec: { min: 5, max: 600 },
  intervalMaxSec: { min: 5, max: 600 },
  lavaDurationSec: { min: 8, max: 300 },
  rocksDurationSec: { min: 8, max: 300 },
  overlapChancePercent: { min: 0, max: 100 },
} as const;
