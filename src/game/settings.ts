import {
  LIMITS,
  type GameSettings,
  type SettingsErrors,
  type SettingsField,
} from './types';

export const SETTINGS_STORAGE_KEY = 'poly-to-lava:settings:v1';

export const DEFAULT_SETTINGS: GameSettings = {
  intervalMinSec: 20,
  intervalMaxSec: 40,
  lavaDurationSec: 20,
  rocksDurationSec: 15,
  overlapChancePercent: 50,
};

export const SETTINGS_FIELDS: SettingsField[] = [
  'intervalMinSec',
  'intervalMaxSec',
  'lavaDurationSec',
  'rocksDurationSec',
  'overlapChancePercent',
];

function rangeMessage(min: number, max: number): string {
  return `Введите целое число от ${min} до ${max}.`;
}

/**
 * Проверяет настройки без «тихого» исправления значений: пользователь должен
 * видеть, что именно мешает запуску.
 */
export function validateSettings(settings: GameSettings): SettingsErrors {
  const errors: SettingsErrors = {};

  for (const field of SETTINGS_FIELDS) {
    const value = settings[field];
    if (!Number.isFinite(value) || !Number.isInteger(value)) {
      errors[field] = 'Введите целое число.';
      continue;
    }

    const { min, max } = LIMITS[field];
    if (value < min || value > max) {
      errors[field] = rangeMessage(min, max);
    }
  }

  if (
    !errors.intervalMinSec &&
    !errors.intervalMaxSec &&
    settings.intervalMaxSec < settings.intervalMinSec
  ) {
    errors.intervalMaxSec = '«До» должно быть не меньше «от».';
  }

  return errors;
}

export function isValidSettings(settings: GameSettings): boolean {
  return Object.keys(validateSettings(settings)).length === 0;
}

/** Приводит произвольные данные из localStorage к безопасным настройкам. */
export function loadSettings(storage: Pick<Storage, 'getItem'> | null): GameSettings {
  if (!storage) return { ...DEFAULT_SETTINGS };

  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_SETTINGS };
    }

    const record = parsed as Record<string, unknown>;
    const candidate = { ...DEFAULT_SETTINGS } as GameSettings;
    for (const field of SETTINGS_FIELDS) {
      if (typeof record[field] === 'number') {
        candidate[field] = record[field] as number;
      }
    }

    return isValidSettings(candidate) ? candidate : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(
  storage: Pick<Storage, 'setItem'> | null,
  settings: GameSettings,
): void {
  try {
    storage?.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Приватный режим или переполненное хранилище не должны ломать игру.
  }
}
