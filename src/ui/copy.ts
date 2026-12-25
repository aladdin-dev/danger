import type { HazardKind } from '../game/types';

export interface HazardCopy {
  /** Название для карточек и настроек (без восклицательного знака). */
  name: string;
  /** Заголовок, который видит ребёнок во время опасности. */
  title: string;
  /** Краткое правило для спокойного экрана. */
  shortRule: string;
  /** Подсказка во время обратного отсчёта. */
  warningInstruction: string;
  /** Короткий заголовок карточки во время активной опасности. */
  cardTitle: string;
  /** Вводная строка над главным заголовком во время активной опасности. */
  activeKicker: string;
  /** Подсказка, пока опасность активна. */
  activeInstruction: string;
  /** Пояснение после отбоя. */
  clearedLead: string;
  /** Короткая фраза для итогового сообщения. */
  clearedShort: string;
  /** Что Алиса произносит в предупреждении. */
  voiceWarning: string;
}

export const HAZARD_COPY: Record<HazardKind, HazardCopy> = {
  lava: {
    name: 'Пол — это лава',
    title: 'Пол — это лава!',
    shortRule:
      'Заберись на диван, стул или кровать — на любую поверхность, кроме пола.',
    warningInstruction:
      'Скорее заберись на диван, стул, кровать — на любую поверхность, кроме пола!',
    cardTitle: 'Оставайся наверху',
    activeKicker: 'Не спускайся, пока Алиса не скажет, что всё позади.',
    activeInstruction: 'Не касайся пола! Оставайся на диване, стуле или кровати.',
    clearedLead: 'Пол больше не лава. Можно слезть на пол и продолжить играть!',
    clearedShort: 'Пол больше не лава',
    voiceWarning: 'Пол — это лава, через пять, четыре, три, два, один.',
  },
  rocks: {
    name: 'С неба сыпятся камни',
    title: 'С неба сыпятся камни!',
    shortRule: 'Схвати подушку, книгу или любую вещь и накрой голову.',
    warningInstruction:
      'Скорее хватай подушку, книгу или любую вещь и накрывай голову!',
    cardTitle: 'Голова накрыта?',
    activeKicker: 'Не опускай руки, пока Алиса не скажет, что всё позади.',
    activeInstruction: 'Держи голову накрытой — подушкой, книгой или любой вещью.',
    clearedLead: 'Камни больше не падают. Можно опустить руки и продолжить играть!',
    clearedShort: 'Камни больше не падают',
    voiceWarning: 'С неба сыпятся камни, через пять, четыре, три, два, один.',
  },
};

export const BOTH_HEADLINE = 'Две опасности сразу!';
export const BOTH_CLEARED_LEAD =
  'Пол больше не лава, и камни больше не падают. Можно двигаться дальше!';
export const BOTH_DANGER_KICKER =
  'Держись! Теперь отбой прозвучит для обеих сразу.';

export function pluralSeconds(value: number): string {
  const n = Math.abs(Math.trunc(value));
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'секунда';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'секунды';
  return 'секунд';
}

export function secondsCountdownLabel(seconds: number): string {
  return `${seconds} ${pluralSeconds(seconds)}`;
}

export function intervalPhrase(min: number, max: number): string {
  return min === max ? `${min} ${pluralSeconds(min)}` : `${min}–${max} секунд`;
}
