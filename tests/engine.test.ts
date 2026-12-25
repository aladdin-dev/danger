import { describe, expect, it } from 'vitest';
import { DangerEngine } from '../src/game/engine';
import { DEFAULT_SETTINGS } from '../src/game/settings';
import type { EngineCallbacks, GameSettings } from '../src/game/types';
import { FakeClock, randomSequence } from './fake-clock';

function settings(overrides: Partial<GameSettings> = {}): GameSettings {
  return {
    ...DEFAULT_SETTINGS,
    intervalMinSec: 20,
    intervalMaxSec: 40,
    lavaDurationSec: 20,
    rocksDurationSec: 15,
    overlapChancePercent: 0,
    ...overrides,
  };
}

interface Harness {
  clock: FakeClock;
  engine: DangerEngine;
  signalStarts: number[];
  signalStops: number[];
  warnings: Array<{ kind: string; extra: boolean; at: number }>;
  dangerStarts: Array<{ kind: string; at: number }>;
  joined: Array<{ kind: string; addedMs: number; at: number }>;
  reminders: number[];
  cleared: Array<{ kinds: string[]; at: number }>;
  stopped: number[];
}

function harness(
  randoms: number[],
  options: { fallbackRandom?: number; settings?: Partial<GameSettings> } = {},
) {
  const clock = new FakeClock();
  const rng = randomSequence(randoms, options.fallbackRandom ?? 0.5);
  const h: Harness = {
    clock,
    engine: null as unknown as DangerEngine,
    signalStarts: [],
    signalStops: [],
    warnings: [],
    dangerStarts: [],
    joined: [],
    reminders: [],
    cleared: [],
    stopped: [],
  };

  const callbacks: EngineCallbacks = {
    onSignalStart: () => h.signalStarts.push(clock.now()),
    onSignalStop: () => h.signalStops.push(clock.now()),
    onWarning: (kind, extra) => h.warnings.push({ kind, extra, at: clock.now() }),
    onDangerStarted: (kind) => h.dangerStarts.push({ kind, at: clock.now() }),
    onHazardJoined: (kind, addedMs) =>
      h.joined.push({ kind, addedMs, at: clock.now() }),
    onDangerReminder: () => h.reminders.push(clock.now()),
    onCleared: (kinds) => h.cleared.push({ kinds: [...kinds], at: clock.now() }),
    onStopped: () => h.stopped.push(clock.now()),
  };

  h.engine = new DangerEngine(
    {
      now: clock.now,
      setTimer: clock.setTimer,
      clearTimer: clock.clearTimer,
      random: rng.next,
    },
    callbacks,
  );

  return { ...h, rng, options };
}

describe('DangerEngine: одиночная опасность', () => {
  it('не начинает первую опасность сразу и выдерживает случайную паузу', () => {
    const h = harness([0.5, 0], { settings: { overlapChancePercent: 0 } });

    expect(h.engine.getSnapshot().status).toBe('stopped');
    h.engine.start(settings());

    let snap = h.engine.getSnapshot();
    expect(snap.status).toBe('calm');
    expect(snap.hazards).toEqual([]);
    expect(snap.sessionStartedAt).toBe(0);
    expect(snap.signalActive).toBe(false);
    expect(snap.nextSignalAt).toBe(28_000);
    expect(h.signalStarts).toEqual([]);
    // 20 + 0.5 × (40 − 20) = 30 секунд.
    expect(snap.nextHazardAt).toBe(30_000);

    h.clock.advance(27_999);
    expect(h.signalStarts).toEqual([]);
    expect(h.engine.getSnapshot().signalActive).toBe(false);

    h.clock.advance(1);
    expect(h.signalStarts).toEqual([28_000]);
    snap = h.engine.getSnapshot();
    expect(snap.status).toBe('calm');
    expect(snap.signalActive).toBe(true);
    expect(snap.nextSignalAt).toBeNull();
    expect(h.warnings).toHaveLength(0);

    h.clock.advance(1_999);
    expect(h.engine.getSnapshot().status).toBe('calm');
    expect(h.warnings).toHaveLength(0);

    h.clock.advance(1);
    snap = h.engine.getSnapshot();
    expect(snap.status).toBe('warning');
    expect(snap.hazards).toEqual([
      { kind: 'lava', state: 'warning', warningEndsAt: 35_000 },
    ]);
    expect(snap.nextHazardAt).toBeNull();
    expect(snap.signalActive).toBe(true);
    expect(h.warnings).toEqual([{ kind: 'lava', extra: false, at: 30_000 }]);
  });

  it('отсчитывает 5 секунд, затем держит опасность ровно заданное время и повторяет «Опасность!» каждые 3 секунды', () => {
    const h = harness([0.5, 0, 0.25]);
    h.engine.start(settings({ lavaDurationSec: 20 }));

    h.clock.advance(30_000);
    expect(h.engine.getSnapshot().status).toBe('warning');

    h.clock.advance(4_999);
    expect(h.engine.getSnapshot().status).toBe('warning');
    h.clock.advance(1);

    let snap = h.engine.getSnapshot();
    expect(snap.status).toBe('danger');
    expect(snap.hazards).toEqual([
      { kind: 'lava', state: 'active', activatedAt: 35_000, added: false },
    ]);
    expect(snap.endsAt).toBe(55_000);
    expect(snap.nextReminderAt).toBe(38_000);
    expect(h.dangerStarts).toEqual([{ kind: 'lava', at: 35_000 }]);
    expect(h.reminders).toEqual([]);

    // Первое «Опасность!» в момент активации даёт onDangerStarted (35 000),
    // затем ровно каждые 3 секунды: 38, 41, 44, 47, 50, 53 секунды.
    h.clock.advance(2_999);
    expect(h.reminders).toEqual([]);
    h.clock.advance(1);
    expect(h.reminders).toEqual([38_000]);
    h.clock.advance(15_000);
    expect(h.reminders).toEqual([38_000, 41_000, 44_000, 47_000, 50_000, 53_000]);
    expect(h.cleared).toEqual([]);
    expect(h.engine.getSnapshot().status).toBe('danger');

    h.clock.advance(1_999);
    expect(h.engine.getSnapshot().status).toBe('danger');
    expect(h.cleared).toEqual([]);
    h.clock.advance(1);

    snap = h.engine.getSnapshot();
    expect(snap.status).toBe('calm');
    expect(snap.endsAt).toBeNull();
    expect(snap.hazards).toEqual([]);
    expect(snap.lastCleared).toEqual({ kinds: ['lava'], at: 55_000 });
    expect(h.cleared).toEqual([{ kinds: ['lava'], at: 55_000 }]);
    expect(h.signalStarts).toEqual([28_000]);
    expect(h.signalStops).toEqual([55_000]);
    expect(snap.signalActive).toBe(false);
    // Следующая пауза 20 + 0.25 × 20 = 25 секунд — уже после отбоя.
    expect(snap.nextHazardAt).toBe(80_000);
    expect(snap.nextSignalAt).toBe(78_000);
  });

  it('поддерживает сценарий с камнями и его отдельную длительность', () => {
    const h = harness([0, 0.8]);
    h.engine.start(
      settings({ intervalMinSec: 10, intervalMaxSec: 10, rocksDurationSec: 12 }),
    );

    h.clock.advance(10_000);
    expect(h.warnings).toEqual([{ kind: 'rocks', extra: false, at: 10_000 }]);

    h.clock.advance(5_000);
    let snap = h.engine.getSnapshot();
    expect(snap.status).toBe('danger');
    expect(snap.hazards[0]).toMatchObject({ kind: 'rocks', state: 'active' });
    expect(snap.endsAt).toBe(27_000);

    h.clock.advance(12_000);
    snap = h.engine.getSnapshot();
    expect(snap.status).toBe('calm');
    expect(h.reminders).toEqual([18_000, 21_000, 24_000]);
    expect(h.cleared).toEqual([{ kinds: ['rocks'], at: 27_000 }]);
    expect(h.signalStarts).toEqual([8_000]);
    expect(h.signalStops).toEqual([27_000]);
  });

  it('после отбоя снова ждёт случайную паузу и может начать следующую опасность', () => {
    const h = harness([0, 0, 0.5, 0.75]);
    h.engine.start(settings());

    // Первая опасность: пауза 20 с, отсчёт 5 с, лава 20 с → отбой в 45 с.
    h.clock.advance(20_000 + 5_000 + 20_000);
    expect(h.engine.getSnapshot().status).toBe('calm');
    expect(h.cleared).toHaveLength(1);
    expect(h.signalStarts).toEqual([18_000]);
    expect(h.signalStops).toEqual([45_000]);

    // 20 + 0.5 × 20 = 30 секунд после отбоя.
    expect(h.engine.getSnapshot().nextHazardAt).toBe(75_000);
    expect(h.engine.getSnapshot().nextSignalAt).toBe(73_000);
    h.clock.advance(29_999);
    expect(h.engine.getSnapshot().status).toBe('calm');
    expect(h.engine.getSnapshot().signalActive).toBe(true);
    h.clock.advance(1);

    const snap = h.engine.getSnapshot();
    expect(snap.status).toBe('warning');
    expect(snap.hazards[0].kind).toBe('rocks');
    expect(snap.lastCleared).toBeNull();
    expect(h.signalStarts).toEqual([18_000, 73_000]);
    expect(h.signalStops).toEqual([45_000]);
    expect(h.warnings).toHaveLength(2);
  });
});

describe('DangerEngine: пересечение опасностей', () => {
  const overlap = settings({
    intervalMinSec: 20,
    intervalMaxSec: 20,
    lavaDurationSec: 20,
    rocksDurationSec: 15,
    overlapChancePercent: 100,
  });

  it('добавляет вторую опасность, продлевает общий таймер и отменяет обе одновременно', () => {
    // [пауза, первая опасность=лава, бросок наложения, время старта второй]
    const h = harness([0, 0, 0.99, 0.5]);
    h.engine.start(overlap);

    h.clock.advance(20_000);
    h.clock.advance(5_000);
    expect(h.dangerStarts).toEqual([{ kind: 'lava', at: 25_000 }]);

    // Вторая опасность стартует в случайный момент, но успевает отсигналить
    // свой 5-секундный отсчёт до конца первой: 33.125 с.
    h.clock.advance(8_125);
    expect(h.warnings).toEqual([
      { kind: 'lava', extra: false, at: 20_000 },
      { kind: 'rocks', extra: true, at: 33_125 },
    ]);
    expect(h.reminders).toEqual([28_000, 31_000]);

    let snap = h.engine.getSnapshot();
    expect(snap.status).toBe('danger');
    expect(snap.endsAt).toBe(45_000);
    expect(snap.nextReminderAt).toBeNull();
    expect(snap.hazards).toEqual([
      { kind: 'lava', state: 'active', activatedAt: 25_000, added: false },
      { kind: 'rocks', state: 'warning', warningEndsAt: 38_125, added: true },
    ]);

    // Ровно через 5 секунд после начала её отсчёта вторая опасность активна.
    h.clock.advance(5_000);

    expect(h.joined).toEqual([{ kind: 'rocks', addedMs: 15_000, at: 38_125 }]);
    expect(h.warnings.filter((w) => w.extra && w.kind === 'rocks')).toHaveLength(1);
    expect(h.cleared).toEqual([]);

    snap = h.engine.getSnapshot();
    expect(snap.status).toBe('danger');
    expect(snap.endsAt).toBe(60_000);
    expect(snap.hazards).toEqual([
      { kind: 'lava', state: 'active', activatedAt: 25_000, added: false },
      {
        kind: 'rocks',
        state: 'active',
        activatedAt: 38_125,
        added: true,
        addedMs: 15_000,
      },
    ]);
    expect(snap.lastAdded).toEqual({ kind: 'rocks', addedMs: 15_000, at: 38_125 });
    expect(snap.nextReminderAt).toBe(41_125);
    expect(snap.signalActive).toBe(true);
    expect(h.signalStarts).toEqual([18_000]);
    expect(h.signalStops).toEqual([]);

    // Пока звучит предупреждение второй опасности, напоминания «Опасность!»
    // не перебивают его. После присоединения ритм 3 секунды возобновляется.
    expect(h.reminders).toEqual([28_000, 31_000]);
    h.clock.advance(20_000); // 58.125 с
    expect(h.reminders).toEqual([
      28_000, 31_000,
      41_125, 44_125, 47_125, 50_125, 53_125, 56_125,
    ]);
    expect(h.engine.getSnapshot().status).toBe('danger');
    expect(h.engine.getSnapshot().signalActive).toBe(true);

    // Первая опасность уже превысила бы исходные 20 секунд, но общий таймер
    // продлён второй опасностью: отбой только в 60 секунд.
    h.clock.advance(1_874);
    expect(h.engine.getSnapshot().status).toBe('danger');
    expect(h.cleared).toEqual([]);
    h.clock.advance(1);

    snap = h.engine.getSnapshot();
    expect(snap.status).toBe('calm');
    expect(snap.hazards).toEqual([]);
    expect(snap.lastCleared).toEqual({ kinds: ['lava', 'rocks'], at: 60_000 });
    expect(h.cleared).toEqual([{ kinds: ['lava', 'rocks'], at: 60_000 }]);
    expect(h.reminders.at(-1)).toBe(59_125);
    expect(h.reminders).toHaveLength(9);
    // Один и тот же сигнал прошёл через обе опасности и выключился в общий отбой.
    expect(h.signalStarts).toEqual([18_000]);
    expect(h.signalStops).toEqual([60_000]);
    expect(snap.signalActive).toBe(false);
  });

  it('не добавляет вторую опасность, если вероятность наложения равна нулю', () => {
    const h = harness([0, 0, 0.5], {
      fallbackRandom: 0.5,
    });
    h.engine.start(settings({ overlapChancePercent: 0 }));

    h.clock.advance(20_000 + 5_000 + 20_000);

    expect(h.warnings).toHaveLength(1);
    expect(h.joined).toEqual([]);
    expect(h.cleared).toEqual([{ kinds: ['lava'], at: 45_000 }]);
  });

  it('при 100% наложения работает и с минимальной длительностью 8 секунд', () => {
    const h = harness([0, 0, 0, 0], { fallbackRandom: 0.5 });
    h.engine.start(
      settings({
        intervalMinSec: 5,
        intervalMaxSec: 5,
        lavaDurationSec: 8,
        rocksDurationSec: 8,
        overlapChancePercent: 100,
      }),
    );

    h.clock.advance(5_000 + 5_000 + 1_500);
    expect(h.warnings).toHaveLength(2);
    expect(h.warnings[1]).toMatchObject({ kind: 'rocks', extra: true });

    h.clock.advance(5_000);
    expect(h.joined).toHaveLength(1);
    expect(h.joined[0]).toMatchObject({ kind: 'rocks', addedMs: 8_000 });
    expect(h.engine.getSnapshot().endsAt).toBe(26_000);

    h.clock.advance(10_500);
    expect(h.cleared).toEqual([{ kinds: ['lava', 'rocks'], at: 26_000 }]);
  });

  it('после общей отмены не оставляет запланированных опасных событий', () => {
    const h = harness([0, 0, 0.99, 0.5], { fallbackRandom: 0.5 });
    h.engine.start(overlap);

    h.clock.advance(60_000);
    const eventsAtClear = {
      signalStarts: h.signalStarts.length,
      signalStops: h.signalStops.length,
      reminders: h.reminders.length,
      warnings: h.warnings.length,
      dangerStarts: h.dangerStarts.length,
      joined: h.joined.length,
    };

    // Сразу после отбоя не остаётся «хвостов» отменённых опасностей: идёт
    // только новая случайная пауза, а сигнал молчит до отдельного лид-ина.
    h.clock.advance(17_999);
    expect(h.reminders.length).toBe(eventsAtClear.reminders);
    expect(h.warnings.length).toBe(eventsAtClear.warnings);
    expect(h.joined.length).toBe(eventsAtClear.joined);
    expect(h.signalStarts.length).toBe(eventsAtClear.signalStarts);
    expect(h.signalStops.length).toBe(eventsAtClear.signalStops);
    expect(h.engine.getSnapshot().signalActive).toBe(false);
    expect(h.engine.getSnapshot().status).toBe('calm');

    // В 78 000 с (за 2 секунды до следующей возможной опасности в 80 000 с)
    // начинается уже новый, отдельный лид-ин сигнала.
    h.clock.advance(1);
    expect(h.signalStarts.length).toBe(eventsAtClear.signalStarts + 1);
    expect(h.signalStops.length).toBe(eventsAtClear.signalStops);
    expect(h.reminders.length).toBe(eventsAtClear.reminders);
    expect(h.warnings.length).toBe(eventsAtClear.warnings);
    expect(h.joined.length).toBe(eventsAtClear.joined);
    expect(h.engine.getSnapshot().signalActive).toBe(true);
    expect(h.engine.getSnapshot().status).toBe('calm');
  });
});

describe('DangerEngine: звуковой сигнал', () => {
  it('включается ровно за 2 секунды до предупреждения, звучит всю опасность и выключается в отбой', () => {
    const h = harness([0.5, 0, 0.5]);
    h.engine.start(settings({ lavaDurationSec: 10, overlapChancePercent: 0 }));

    let snap = h.engine.getSnapshot();
    expect(snap.nextHazardAt).toBe(30_000);
    expect(snap.nextSignalAt).toBe(28_000);
    expect(snap.signalActive).toBe(false);

    h.clock.advance(28_000);
    snap = h.engine.getSnapshot();
    expect(h.signalStarts).toEqual([28_000]);
    expect(snap.status).toBe('calm');
    expect(snap.signalActive).toBe(true);
    expect(snap.nextSignalAt).toBeNull();
    expect(h.warnings).toEqual([]);

    h.clock.advance(2_000);
    expect(h.warnings).toEqual([{ kind: 'lava', extra: false, at: 30_000 }]);
    expect(h.engine.getSnapshot().status).toBe('warning');
    expect(h.signalStops).toEqual([]);

    h.clock.advance(5_000);
    expect(h.engine.getSnapshot().status).toBe('danger');
    expect(h.engine.getSnapshot().signalActive).toBe(true);
    expect(h.signalStarts).toEqual([28_000]);

    h.clock.advance(10_000);
    snap = h.engine.getSnapshot();
    expect(snap.status).toBe('calm');
    expect(snap.signalActive).toBe(false);
    expect(snap.lastCleared).toEqual({ kinds: ['lava'], at: 45_000 });
    expect(h.signalStarts).toEqual([28_000]);
    expect(h.signalStops).toEqual([45_000]);
    // Следующая пауза 30 с: сигнал снова включится за 2 с до нового предупреждения.
    expect(snap.nextHazardAt).toBe(75_000);
    expect(snap.nextSignalAt).toBe(73_000);

    h.clock.advance(27_999);
    expect(h.signalStarts).toEqual([28_000]);
    expect(h.engine.getSnapshot().signalActive).toBe(false);
    h.clock.advance(1);
    expect(h.signalStarts).toEqual([28_000, 73_000]);
    expect(h.engine.getSnapshot().status).toBe('calm');
    expect(h.engine.getSnapshot().signalActive).toBe(true);
    expect(h.warnings).toHaveLength(1);
  });

  it('не перезапускает сигнал при наложении и не выключает его раньше общего отбоя', () => {
    const h = harness([0, 0, 0.99, 0.5]);
    h.engine.start(
      settings({
        intervalMinSec: 20,
        intervalMaxSec: 20,
        lavaDurationSec: 20,
        rocksDurationSec: 15,
        overlapChancePercent: 100,
      }),
    );

    h.clock.advance(18_000);
    expect(h.signalStarts).toEqual([18_000]);
    expect(h.engine.getSnapshot().signalActive).toBe(true);

    h.clock.advance(2_000); // 20 000 — первое предупреждение
    expect(h.engine.getSnapshot().status).toBe('warning');
    expect(h.signalStarts).toEqual([18_000]);
    expect(h.signalStops).toEqual([]);

    h.clock.advance(5_000); // 25 000 — лава активна
    expect(h.engine.getSnapshot().status).toBe('danger');
    expect(h.signalStops).toEqual([]);

    h.clock.advance(8_125); // 33 125 — предупреждение о камнях
    expect(h.warnings[1]).toMatchObject({ kind: 'rocks', extra: true });
    expect(h.signalStarts).toEqual([18_000]);
    expect(h.signalStops).toEqual([]);

    h.clock.advance(5_000); // 38 125 — камни присоединились
    expect(h.joined).toHaveLength(1);
    expect(h.signalStarts).toEqual([18_000]);
    expect(h.signalStops).toEqual([]);
    expect(h.engine.getSnapshot().signalActive).toBe(true);

    h.clock.advance(21_000); // 59 125 — опасность всё ещё идёт
    expect(h.engine.getSnapshot().status).toBe('danger');
    expect(h.engine.getSnapshot().signalActive).toBe(true);
    expect(h.signalStops).toEqual([]);
    expect(h.cleared).toEqual([]);

    h.clock.advance(875); // 60 000 — общий отбой
    expect(h.cleared).toEqual([{ kinds: ['lava', 'rocks'], at: 60_000 }]);
    expect(h.signalStarts).toEqual([18_000]);
    expect(h.signalStops).toEqual([60_000]);
    expect(h.engine.getSnapshot().signalActive).toBe(false);
  });

  it('останавливает сигнал при завершении игры, в том числе в двухсекундной паузе перед предупреждением', () => {
    const h = harness([0.5, 0, 0.25]);
    h.engine.start(settings());

    h.clock.advance(28_000);
    expect(h.signalStarts).toEqual([28_000]);
    expect(h.engine.getSnapshot().signalActive).toBe(true);
    h.clock.advance(1_000);
    expect(h.warnings).toEqual([]);

    h.engine.stop();
    const snap = h.engine.getSnapshot();
    expect(snap.status).toBe('stopped');
    expect(snap.signalActive).toBe(false);
    expect(snap.nextSignalAt).toBeNull();
    expect(h.signalStops).toEqual([29_000]);
    expect(h.stopped).toEqual([29_000]);
    expect(h.warnings).toEqual([]);

    h.clock.advance(1_000_000);
    expect(h.signalStarts).toEqual([28_000]);
    expect(h.signalStops).toEqual([29_000]);
    expect(h.warnings).toEqual([]);
  });
});

describe('DangerEngine: управление сессией', () => {
  it('останавливает игру, снимает все таймеры и не присылает события после стопа', () => {
    const h = harness([0.5, 0]);
    h.engine.start(settings());

    h.clock.advance(30_000 + 5_000 + 3_000);
    expect(h.engine.getSnapshot().status).toBe('danger');
    expect(h.engine.getSnapshot().signalActive).toBe(true);
    h.engine.stop();

    expect(h.engine.getSnapshot().status).toBe('stopped');
    expect(h.engine.getSnapshot().signalActive).toBe(false);
    expect(h.engine.getSnapshot().nextSignalAt).toBeNull();
    expect(h.signalStarts).toEqual([28_000]);
    expect(h.signalStops).toEqual([38_000]);
    expect(h.stopped).toEqual([38_000]);
    expect(h.clock.pendingCount()).toBe(0);

    const afterStop = JSON.stringify({
      signalStarts: h.signalStarts,
      signalStops: h.signalStops,
      warnings: h.warnings,
      reminders: h.reminders,
      cleared: h.cleared,
      joined: h.joined,
    });
    h.clock.advance(1_000_000);
    expect(
      JSON.stringify({
        signalStarts: h.signalStarts,
        signalStops: h.signalStops,
        warnings: h.warnings,
        reminders: h.reminders,
        cleared: h.cleared,
        joined: h.joined,
      }),
    ).toBe(afterStop);
  });

  it('не даёт запустить игру с некорректными настройками или запустить её дважды', () => {
    const h = harness([0.5]);
    expect(() => h.engine.start(settings({ intervalMinSec: 0 }))).toThrow();
    h.engine.start(settings());
    expect(() => h.engine.start(settings())).toThrow('уже запущена');
  });

  it('снимок в состоянии предупреждения не содержит активных опасностей', () => {
    const h = harness([0, 0]);
    h.engine.start(settings({ intervalMinSec: 5, intervalMaxSec: 5 }));
    h.clock.advance(5_000);
    const snap = h.engine.getSnapshot();
    expect(snap.status).toBe('warning');
    expect(snap.endsAt).toBeNull();
    expect(snap.nextReminderAt).toBeNull();
    expect(snap.hazards.every((hazard) => hazard.state === 'warning')).toBe(true);
  });
});
