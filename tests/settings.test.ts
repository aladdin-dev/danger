import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  SETTINGS_STORAGE_KEY,
  validateSettings,
} from '../src/game/settings';
import type { GameSettings } from '../src/game/types';

function memoryStorage(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(SETTINGS_STORAGE_KEY, initial);
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe('Настройки игры', () => {
  it('по умолчанию задают безопасный случайный интервал и точные длительности', () => {
    expect(validateSettings(DEFAULT_SETTINGS)).toEqual({});
    expect(DEFAULT_SETTINGS.intervalMinSec).toBeGreaterThanOrEqual(5);
    expect(DEFAULT_SETTINGS.intervalMaxSec).toBeGreaterThan(DEFAULT_SETTINGS.intervalMinSec);
    expect(DEFAULT_SETTINGS.overlapChancePercent).toBeGreaterThan(0);
  });

  it('требует целые числа в допустимых пределах', () => {
    const invalid = {
      ...DEFAULT_SETTINGS,
      intervalMinSec: 4,
      intervalMaxSec: 601,
      lavaDurationSec: 7,
      rocksDurationSec: 301,
      overlapChancePercent: 101,
    } as GameSettings;

    const errors = validateSettings(invalid);
    expect(errors.intervalMinSec).toBeTruthy();
    expect(errors.intervalMaxSec).toBeTruthy();
    expect(errors.lavaDurationSec).toBeTruthy();
    expect(errors.rocksDurationSec).toBeTruthy();
    expect(errors.overlapChancePercent).toBeTruthy();
  });

  it('не принимает дробные и нечисловые значения', () => {
    const errors = validateSettings({
      ...DEFAULT_SETTINGS,
      intervalMinSec: 10.5,
      intervalMaxSec: Number.NaN,
      lavaDurationSec: Number.POSITIVE_INFINITY,
    });
    expect(errors.intervalMinSec).toBe('Введите целое число.');
    expect(errors.intervalMaxSec).toBe('Введите целое число.');
    expect(errors.lavaDurationSec).toBe('Введите целое число.');
  });

  it('не разрешает «до» меньше «от»', () => {
    const errors = validateSettings({
      ...DEFAULT_SETTINGS,
      intervalMinSec: 50,
      intervalMaxSec: 30,
    });
    expect(Object.keys(errors)).toEqual(['intervalMaxSec']);
    expect(errors.intervalMaxSec).toContain('не меньше');
  });

  it('разрешает равные границы интервала и крайние допустимые значения', () => {
    expect(
      validateSettings({
        intervalMinSec: 5,
        intervalMaxSec: 5,
        lavaDurationSec: 8,
        rocksDurationSec: 300,
        overlapChancePercent: 0,
      }),
    ).toEqual({});
    expect(
      validateSettings({
        intervalMinSec: 600,
        intervalMaxSec: 600,
        lavaDurationSec: 300,
        rocksDurationSec: 8,
        overlapChancePercent: 100,
      }),
    ).toEqual({});
  });

  it('сохраняет и загружает настройки из localStorage', () => {
    const storage = memoryStorage();
    const values: GameSettings = {
      intervalMinSec: 15,
      intervalMaxSec: 30,
      lavaDurationSec: 12,
      rocksDurationSec: 9,
      overlapChancePercent: 30,
    };
    saveSettings(storage, values);
    expect(loadSettings(storage)).toEqual(values);
  });

  it('не падает на мусоре, частичных и невалидных данных', () => {
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(memoryStorage('not-json'))).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(memoryStorage('[]'))).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(memoryStorage('{"intervalMinSec":1}'))).toEqual(DEFAULT_SETTINGS);
    expect(
      loadSettings(memoryStorage(JSON.stringify({ intervalMinSec: 50, intervalMaxSec: 25 }))),
    ).toEqual(DEFAULT_SETTINGS);

    // Недостающие поля дополняются значениями по умолчанию, если итог валиден.
    const loaded = loadSettings(
      memoryStorage(JSON.stringify({ intervalMinSec: 25, intervalMaxSec: 35 })),
    );
    expect(loaded).toEqual({
      ...DEFAULT_SETTINGS,
      intervalMinSec: 25,
      intervalMaxSec: 35,
    });
  });
});
