import { expect, type Page } from '@playwright/test';
import type { Snapshot } from '../../src/game/types';

export const GAME_URL = '/danger/?debug=1';

export interface DebugLogEntry {
  type: string;
  at: number;
  clip?: string;
  text?: string;
  message?: string;
  [key: string]: unknown;
}

export interface DebugState {
  snapshot: Snapshot;
  now: number;
  log: DebugLogEntry[];
  voiceSpeaking: boolean;
  voiceLoaded: boolean;
  signalPlaying: boolean;
  starting: boolean;
}

declare global {
  interface Window {
    __lavaGame: {
      getState: () => DebugState;
    };
  }
}

export function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export async function readState(page: Page): Promise<DebugState> {
  return page.evaluate(() => window.__lavaGame.getState());
}

export async function setOverlap(page: Page, value: number): Promise<void> {
  await page.locator('#overlapChance').evaluate((element, nextValue) => {
    const input = element as HTMLInputElement;
    input.value = String(nextValue);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

export interface FastSettings {
  min?: number;
  max?: number;
  lava?: number;
  rocks?: number;
  overlap?: number;
}

/** Минимальные допустимые значения, чтобы длинные сценарии шли быстрее. */
export async function configureFastGame(
  page: Page,
  settings: FastSettings = {},
): Promise<void> {
  const {
    min = 5,
    max = 5,
    lava = 8,
    rocks = 8,
    overlap = 0,
  } = settings;

  await page.locator('#intervalMin').fill(String(min));
  await page.locator('#intervalMax').fill(String(max));
  await page.locator('#lavaDuration').fill(String(lava));
  await page.locator('#rocksDuration').fill(String(rocks));
  await setOverlap(page, overlap);
}

/** Детерминированное «случайное» число: 0 — лава, 0.8 — камни. */
export async function useFixedRandom(page: Page, value = 0): Promise<void> {
  await page.addInitScript((fixed) => {
    Math.random = () => fixed;
  }, value);
}

export async function startGame(page: Page): Promise<void> {
  await page.locator('#startButton').click();
  await waitForStatus(page, 'calm');
}

export async function waitForStatus(
  page: Page,
  status: 'stopped' | 'calm' | 'warning' | 'danger',
  timeout = 20_000,
): Promise<void> {
  await page.waitForFunction(
    (expected) => document.querySelector('#app')?.getAttribute('data-status') === expected,
    status,
    { timeout },
  );
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
}

export function voiceCues(log: DebugLogEntry[]): Array<{ clip: string; at: number; text?: string }> {
  return log
    .filter((entry) => entry.type === 'voice-cue')
    .map((entry) => ({
      clip: entry.clip ?? '',
      at: entry.at,
      text: entry.text,
    }));
}

export function signalEvents(log: DebugLogEntry[]): { starts: number[]; stops: number[] } {
  return {
    starts: log
      .filter((entry) => entry.type === 'signal-start')
      .map((entry) => entry.at),
    stops: log
      .filter((entry) => entry.type === 'signal-stop')
      .map((entry) => entry.at),
  };
}

/** Проверяет, что интервал между метками близок к ожидаемому (допуск на таймеры). */
export function expectNear(
  actual: number,
  expected: number,
  tolerance = 350,
): void {
  expect(
    Math.abs(actual - expected),
    `ожидалось ≈ ${expected} мс, получено ${actual.toFixed(1)} мс`,
  ).toBeLessThanOrEqual(tolerance);
}
