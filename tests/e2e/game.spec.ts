import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  GAME_URL,
  configureFastGame,
  expectNear,
  expectNoHorizontalOverflow,
  normalizeText,
  readState,
  setOverlap,
  signalEvents,
  startGame,
  useFixedRandom,
  voiceCues,
  waitForStatus,
} from './helpers';

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

test('стартовый экран: зелёный, с настройками по умолчанию и правилами', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(GAME_URL, { waitUntil: 'networkidle' });

  await expect(page.locator('#app')).toHaveAttribute('data-status', 'stopped');
  await expect(page.locator('#app')).toHaveAttribute('data-tone', 'safe');
  expect(normalizeText(await page.locator('#startTitle').innerText())).toBe(
    'Пол — это лава!',
  );
  await expect(page.locator('#startButton')).toBeEnabled();
  await expect(page.locator('#setupPanel')).toBeVisible();
  await expect(page.locator('#sessionPanel')).toBeHidden();

  await expect(page.locator('#intervalMin')).toHaveValue('20');
  await expect(page.locator('#intervalMax')).toHaveValue('40');
  await expect(page.locator('#lavaDuration')).toHaveValue('20');
  await expect(page.locator('#rocksDuration')).toHaveValue('15');
  await expect(page.locator('#overlapChance')).toHaveValue('50');
  await expect(page.locator('#overlapOutput')).toHaveText('50%');
  await expect(page.locator('.rule-card__title')).toHaveText([
    'Пол — это лава!',
    'С неба сыпятся камни!',
  ]);

  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
  expect(errors).toEqual([]);
});

test('настройки проверяются, поясняют ошибки и сохраняются после перезагрузки', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(GAME_URL, { waitUntil: 'networkidle' });

  await page.locator('#intervalMin').fill('4');
  await expect(page.locator('#error-intervalMinSec')).toBeVisible();
  await expect(page.locator('#error-intervalMinSec')).toContainText('от 5 до 600');
  await expect(page.locator('#intervalMin')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#formError')).toBeVisible();
  await expect(page.locator('#startButton')).toBeDisabled();

  await page.locator('#intervalMin').fill('30');
  await page.locator('#intervalMax').fill('20');
  await expect(page.locator('#error-intervalMaxSec')).toHaveText(
    '«До» должно быть не меньше «от».',
  );
  await expect(page.locator('#startButton')).toBeDisabled();

  await page.locator('#intervalMax').fill('45');
  await expect(page.locator('#error-intervalMaxSec')).toBeHidden();
  await expect(page.locator('#startButton')).toBeEnabled();

  await page.locator('#lavaDuration').fill('');
  await expect(page.locator('#error-lavaDurationSec')).toHaveText('Введите целое число.');
  await expect(page.locator('#startButton')).toBeDisabled();
  await page.locator('#lavaDuration').fill('12');

  await page.locator('#rocksDuration').fill('7');
  await expect(page.locator('#error-rocksDurationSec')).toContainText('от 8 до 300');
  await expect(page.locator('#startButton')).toBeDisabled();
  await page.locator('#rocksDuration').fill('14');

  await setOverlap(page, 75);
  await expect(page.locator('#overlapOutput')).toHaveText('75%');
  await expect(page.locator('#startButton')).toBeEnabled();
  await expect(page.locator('.field-error:visible')).toHaveCount(0);
  await expect(page.locator('#firstHazardHint')).toContainText('через 30–45 секунд');

  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('#intervalMin')).toHaveValue('30');
  await expect(page.locator('#intervalMax')).toHaveValue('45');
  await expect(page.locator('#lavaDuration')).toHaveValue('12');
  await expect(page.locator('#rocksDuration')).toHaveValue('14');
  await expect(page.locator('#overlapChance')).toHaveValue('75');
  await expect(page.locator('#overlapOutput')).toHaveText('75%');
  await expect(page.locator('#startButton')).toBeEnabled();

  expect(errors).toEqual([]);
});

test('кнопка «Проверить голос» загружает реплики Алисы и звуковой сигнал и произносит предупреждение', async ({
  page,
}) => {
  const errors = collectErrors(page);
  const audioResponses: Array<{ url: string; status: number }> = [];
  page.on('response', (response) => {
    if (response.url().includes('/audio/')) {
      audioResponses.push({ url: response.url(), status: response.status() });
    }
  });

  await page.goto(GAME_URL, { waitUntil: 'networkidle' });
  expect(audioResponses.length).toBeGreaterThanOrEqual(7);
  expect(audioResponses.every((response) => response.status === 200)).toBe(true);
  for (const file of [
    'toy-buzzer.wav',
    'lava-warning.wav',
    'rocks-warning.wav',
    'danger.wav',
    'clear-lava.wav',
    'clear-rocks.wav',
    'clear-both.wav',
  ]) {
    expect(audioResponses.some((response) => response.url.endsWith(file))).toBe(true);
  }

  await page.locator('#testVoice').click();
  await page.waitForFunction(
    () => window.__lavaGame.getState().voiceSpeaking &&
      window.__lavaGame.getState().voiceLoaded,
    null,
    { timeout: 10_000 },
  );

  await expect(page.locator('#setupVoiceStatus')).toHaveText('Алиса говорит…');
  const during = await readState(page);
  expect(during.voiceSpeaking).toBe(true);
  expect(during.voiceLoaded).toBe(true);
  const cue = during.log.find((entry) => entry.type === 'voice-cue');
  expect(cue?.clip).toBe('lava-warning');
  expect(cue?.text).toContain('Через пять');

  await page.waitForFunction(
    () => !window.__lavaGame.getState().voiceSpeaking,
    null,
    { timeout: 10_000 },
  );
  await expect(page.locator('#setupVoiceStatus')).toHaveText(
    'Голос Алисы готов. Проверьте громкость.',
  );

  expect(errors).toEqual([]);
});

test('сценарий 1: «Пол — это лава» — 5 секунд отсчёта, точная длительность и отбой', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await useFixedRandom(page, 0);
  await page.goto(GAME_URL, { waitUntil: 'networkidle' });
  await configureFastGame(page, { min: 5, max: 5, lava: 8, rocks: 8, overlap: 0 });
  await startGame(page);

  const started = await readState(page);
  expect(started.snapshot.status).toBe('calm');
  expect(started.snapshot.hazards).toEqual([]);
  expect(started.snapshot.signalActive).toBe(false);
  expect(started.signalPlaying).toBe(false);
  expect(
    Math.round(started.snapshot.nextHazardAt! - started.snapshot.sessionStartedAt!),
  ).toBe(5_000);
  expect(
    Math.round(started.snapshot.nextSignalAt! - started.snapshot.sessionStartedAt!),
  ).toBe(3_000);
  expect(started.now - started.snapshot.sessionStartedAt!).toBeLessThan(2_000);
  await expect(page.locator('#app')).toHaveAttribute('data-tone', 'safe');
  await expect(page.locator('#sessionTitle')).toHaveText('Алиса на посту');
  await expect(page.locator('#setupPanel')).toBeHidden();
  await expect(page.locator('#sessionPanel')).toBeVisible();

  // За 2 секунды до предупреждения уже звучит сигнал, но экран ещё зелёный.
  await page.waitForFunction(
    () => {
      const state = window.__lavaGame.getState();
      return state.snapshot.signalActive && state.signalPlaying;
    },
    null,
    { timeout: 4_500 },
  );
  const leadIn = await readState(page);
  expect(leadIn.snapshot.status).toBe('calm');
  expect(leadIn.snapshot.signalActive).toBe(true);
  expect(leadIn.signalPlaying).toBe(true);
  expect(leadIn.snapshot.hazards).toEqual([]);
  await expect(page.locator('#app')).toHaveAttribute('data-tone', 'safe');

  await waitForStatus(page, 'warning', 9_000);
  const warning = await readState(page);
  expect(warning.snapshot.signalActive).toBe(true);
  expect(warning.signalPlaying).toBe(true);
  await expect(page.locator('#app')).toHaveAttribute('data-tone', 'danger');
  await expect(page.locator('.alert-board--warning')).toBeVisible();
  expect(normalizeText(await page.locator('#alertTitle').innerText())).toBe(
    'Пол — это лава!',
  );
  const countdown = Number(await page.locator('[data-countdown-number]').first().innerText());
  expect(countdown).toBeGreaterThanOrEqual(1);
  expect(countdown).toBeLessThanOrEqual(5);
  expect(normalizeText(await page.locator('.alert-instruction').innerText())).toContain(
    'диван, стул, кровать',
  );

  await waitForStatus(page, 'danger', 7_000);
  const danger = await readState(page);
  const first = danger.snapshot.hazards[0];
  expect(danger.snapshot.hazards).toHaveLength(1);
  expect(first).toMatchObject({ kind: 'lava', state: 'active', added: false });
  expect(Math.round(danger.snapshot.endsAt! - first.activatedAt!)).toBe(8_000);
  expect(danger.snapshot.signalActive).toBe(true);
  expect(danger.signalPlaying).toBe(true);
  expect(normalizeText(await page.locator('#alertTitle').innerText())).toBe(
    'Пол — это лава!',
  );
  await expect(page.locator('.status-badge')).toContainText('Опасность!');
  await expect(page.locator('[data-hazard-active="lava"]')).toBeVisible();
  await expect(page.locator('[data-timer-number]')).toHaveText(/^[78]$/);

  await waitForStatus(page, 'calm', 11_000);
  const cleared = await readState(page);
  expect(cleared.snapshot.status).toBe('calm');
  expect(cleared.snapshot.lastCleared?.kinds).toEqual(['lava']);
  expect(
    Math.abs(cleared.snapshot.lastCleared!.at - danger.snapshot.endsAt!),
  ).toBeLessThan(400);
  await expect(page.locator('#app')).toHaveAttribute('data-tone', 'safe');
  expect(normalizeText(await page.locator('#calmTitle').innerText())).toBe(
    'Опасность миновала!',
  );
  await expect(page.locator('.hero__lead')).toContainText('Пол больше не лава');

  const cues = voiceCues(cleared.log);
  expect(cues.map((cue) => cue.clip)).toEqual([
    'lava-warning',
    'danger',
    'danger',
    'danger',
    'clear-lava',
  ]);
  expectNear(cues[1].at - cues[0].at, 5_000);
  expectNear(cues[2].at - cues[1].at, 3_000);
  expectNear(cues[3].at - cues[2].at, 3_000);
  expectNear(cues[4].at - cues[1].at, 8_000);
  expectNear(cues[4].at - cleared.snapshot.lastCleared!.at, 0, 120);

  const signal = signalEvents(cleared.log);
  expect(signal.starts).toHaveLength(1);
  expect(signal.stops).toHaveLength(1);
  // Старт сигнала — ровно за 2 секунды до первых слов Алисы.
  expectNear(cues[0].at - signal.starts[0], 2_000);
  // Выключение сигнала совпадает с моментом отбоя.
  expectNear(cues[4].at - signal.stops[0], 0, 120);
  expect(cleared.snapshot.signalActive).toBe(false);
  expect(cleared.signalPlaying).toBe(false);

  expect(errors).toEqual([]);
});

test('сценарий 2: «С неба сыпятся камни» — отдельная длительность, отбой и голосовые реплики', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await useFixedRandom(page, 0.8);
  await page.goto(GAME_URL, { waitUntil: 'networkidle' });
  await configureFastGame(page, { min: 5, max: 5, lava: 8, rocks: 8, overlap: 0 });
  await startGame(page);

  await waitForStatus(page, 'warning', 9_000);
  await expect(page.locator('.alert-board--warning.alert-board--rocks')).toBeVisible();
  expect(normalizeText(await page.locator('#alertTitle').innerText())).toBe(
    'С неба сыпятся камни!',
  );
  expect(normalizeText(await page.locator('.alert-instruction').innerText())).toContain(
    'накрывай голову',
  );

  await waitForStatus(page, 'danger', 7_000);
  const danger = await readState(page);
  const first = danger.snapshot.hazards[0];
  expect(danger.snapshot.hazards).toHaveLength(1);
  expect(first).toMatchObject({ kind: 'rocks', state: 'active', added: false });
  expect(Math.round(danger.snapshot.endsAt! - first.activatedAt!)).toBe(8_000);
  expect(danger.snapshot.signalActive).toBe(true);
  expect(danger.signalPlaying).toBe(true);
  await expect(page.locator('[data-hazard-active="rocks"]')).toBeVisible();
  await expect(page.locator('[data-hazard-active="rocks"]')).toContainText('Голова накрыта?');

  await waitForStatus(page, 'calm', 11_000);
  const cleared = await readState(page);
  expect(cleared.snapshot.lastCleared?.kinds).toEqual(['rocks']);
  await expect(page.locator('#app')).toHaveAttribute('data-tone', 'safe');
  expect(normalizeText(await page.locator('#calmTitle').innerText())).toBe(
    'Опасность миновала!',
  );
  await expect(page.locator('.hero__lead')).toContainText('Камни больше не падают');

  const cues = voiceCues(cleared.log);
  expect(cues.map((cue) => cue.clip)).toEqual([
    'rocks-warning',
    'danger',
    'danger',
    'danger',
    'clear-rocks',
  ]);
  expectNear(cues[1].at - cues[0].at, 5_000);
  expectNear(cues[2].at - cues[1].at, 3_000);
  expectNear(cues[3].at - cues[2].at, 3_000);
  expectNear(cues[4].at - cues[1].at, 8_000);

  const signal = signalEvents(cleared.log);
  expect(signal.starts).toHaveLength(1);
  expect(signal.stops).toHaveLength(1);
  expectNear(cues[0].at - signal.starts[0], 2_000);
  expectNear(cues[4].at - signal.stops[0], 0, 120);
  expect(cleared.snapshot.signalActive).toBe(false);
  expect(cleared.signalPlaying).toBe(false);

  expect(errors).toEqual([]);
});

test('пересечение: вторая опасность добавляет время, напоминания не перебивают её отсчёт, отбой общий', async ({
  page,
}) => {
  test.setTimeout(85_000);
  const errors = collectErrors(page);
  await useFixedRandom(page, 0);
  await page.goto(GAME_URL, { waitUntil: 'networkidle' });
  await configureFastGame(page, { min: 5, max: 5, lava: 8, rocks: 8, overlap: 100 });
  await startGame(page);

  await waitForStatus(page, 'warning', 9_000);
  await waitForStatus(page, 'danger', 7_000);
  const initial = await readState(page);
  const initialEndsAt = initial.snapshot.endsAt!;
  expect(initial.snapshot.hazards).toHaveLength(1);
  expect(initial.snapshot.hazards[0]).toMatchObject({
    kind: 'lava',
    state: 'active',
    added: false,
  });
  expect(Math.round(initialEndsAt - initial.snapshot.hazards[0].activatedAt!)).toBe(8_000);
  expect(voiceCues(initial.log).map((cue) => cue.clip)).toEqual(['lava-warning', 'danger']);
  expect(initial.snapshot.signalActive).toBe(true);
  expect(initial.signalPlaying).toBe(true);
  expect(signalEvents(initial.log).starts).toHaveLength(1);
  expect(signalEvents(initial.log).stops).toHaveLength(0);

  await page.waitForFunction(
    () => {
      const hazards = window.__lavaGame.getState().snapshot.hazards;
      return hazards.length === 2 && hazards.some((hazard) => hazard.state === 'warning');
    },
    null,
    { timeout: 4_500 },
  );
  const pending = await readState(page);
  expect(pending.snapshot.status).toBe('danger');
  expect(pending.snapshot.endsAt).toBe(initialEndsAt);
  expect(pending.snapshot.nextReminderAt).toBeNull();
  expect(pending.signalPlaying).toBe(true);
  expect(signalEvents(pending.log).starts).toHaveLength(1);
  expect(signalEvents(pending.log).stops).toHaveLength(0);
  expect(pending.snapshot.hazards).toEqual([
    { kind: 'lava', state: 'active', activatedAt: initial.snapshot.hazards[0].activatedAt, added: false },
    expect.objectContaining({ kind: 'rocks', state: 'warning', added: true }),
  ]);

  // Голос произносит предупреждение о камнях, но не перебивает его «Опасностью!».
  expect(voiceCues(pending.log).map((cue) => cue.clip)).toEqual([
    'lava-warning',
    'danger',
    'rocks-warning',
  ]);
  await expect(page.locator('[data-hazard-pending="rocks"]')).toBeVisible();
  await expect(page.locator('[data-hazard-pending="rocks"] [data-countdown-number]')).toHaveText(
    /^[1-5]$/,
  );
  expect(normalizeText(await page.locator('#alertTitle').innerText())).toBe(
    'Пол — это лава!',
  );
  await expect(page.locator('#app')).toHaveAttribute('data-tone', 'danger');

  await page.waitForFunction(
    () => {
      const hazards = window.__lavaGame.getState().snapshot.hazards;
      return hazards.length === 2 && hazards.every((hazard) => hazard.state === 'active');
    },
    null,
    { timeout: 8_000 },
  );
  const joined = await readState(page);
  expect(joined.snapshot.status).toBe('danger');
  expect(joined.snapshot.hazards).toHaveLength(2);
  expect(joined.snapshot.hazards.every((hazard) => hazard.state === 'active')).toBe(true);
  expect(joined.snapshot.endsAt!).toBeCloseTo(initialEndsAt + 8_000, 5);
  expect(joined.snapshot.lastAdded).toMatchObject({ kind: 'rocks', addedMs: 8_000 });
  expect(joined.snapshot.signalActive).toBe(true);
  expect(joined.signalPlaying).toBe(true);
  expect(signalEvents(joined.log).starts).toHaveLength(1);
  expect(signalEvents(joined.log).stops).toHaveLength(0);

  expect(normalizeText(await page.locator('#alertTitle').innerText())).toBe(
    'Две опасности сразу!',
  );
  await expect(page.locator('[data-hazard-active]')).toHaveCount(2);
  await expect(page.locator('[data-added-banner]')).toBeVisible();
  await expect(page.locator('[data-added-banner]')).toHaveText('+8 секунд');

  const joinedCues = voiceCues(joined.log);
  expect(joinedCues.map((cue) => cue.clip)).toEqual([
    'lava-warning',
    'danger',
    'rocks-warning',
    'danger',
  ]);
  expectNear(joinedCues[2].at - joinedCues[1].at, 1_500);
  expectNear(joinedCues[3].at - joinedCues[2].at, 5_000);
  expectNear(joined.snapshot.lastAdded!.at - joinedCues[3].at, 0, 80);

  await waitForStatus(page, 'calm', 14_000);
  const cleared = await readState(page);
  expect(cleared.snapshot.lastCleared?.kinds).toEqual(['lava', 'rocks']);
  expect(cleared.snapshot.hazards).toEqual([]);
  expect(cleared.now - cleared.snapshot.lastCleared!.at).toBeLessThan(400);
  await expect(page.locator('#app')).toHaveAttribute('data-tone', 'safe');
  expect(normalizeText(await page.locator('#calmTitle').innerText())).toBe(
    'Опасность миновала!',
  );
  await expect(page.locator('.hero__lead')).toContainText(
    'Пол больше не лава, и камни больше не падают',
  );

  const cues = voiceCues(cleared.log);
  expect(cues.map((cue) => cue.clip)).toEqual([
    'lava-warning',
    'danger',
    'rocks-warning',
    'danger',
    'danger',
    'danger',
    'danger',
    'clear-both',
  ]);
  expectNear(cues[1].at - cues[0].at, 5_000);
  expectNear(cues[2].at - cues[1].at, 1_500);
  expectNear(cues[3].at - cues[2].at, 5_000);
  expectNear(cues[4].at - cues[3].at, 3_000);
  expectNear(cues[5].at - cues[4].at, 3_000);
  expectNear(cues[6].at - cues[5].at, 3_000);
  // Отбой — через 9,5 секунды после присоединения камней: остаток лавы
  // (1,5 с) + добавленные 8 секунд. Ровно в этот момент замолкают обе.
  expectNear(cues[7].at - cues[3].at, 9_500);
  expectNear(cues[7].at - cleared.snapshot.lastCleared!.at, 0, 120);

  const signal = signalEvents(cleared.log);
  expect(signal.starts).toHaveLength(1);
  expect(signal.stops).toHaveLength(1);
  expectNear(cues[0].at - signal.starts[0], 2_000);
  // Один сигнал не перезапускался и замолчал только в общий отбой.
  expectNear(signal.stops[0] - cues[3].at, 9_500);
  expectNear(cues[7].at - signal.stops[0], 0, 120);
  expect(cleared.snapshot.signalActive).toBe(false);
  expect(cleared.signalPlaying).toBe(false);

  expect(errors).toEqual([]);
});

test('мобильная вёрстка, доступность тревожных экранов и экстренная остановка', async ({
  page,
}) => {
  test.setTimeout(65_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await useFixedRandom(page, 0);
  await page.goto(GAME_URL, { waitUntil: 'networkidle' });
  await expectNoHorizontalOverflow(page);

  await configureFastGame(page, { min: 5, max: 5, lava: 8, rocks: 8, overlap: 0 });
  await startGame(page);
  await expectNoHorizontalOverflow(page);

  await waitForStatus(page, 'warning', 9_000);
  await expectNoHorizontalOverflow(page);
  const warningBox = await page.locator('.alert-board').boundingBox();
  expect(warningBox).not.toBeNull();
  expect(warningBox!.x).toBeGreaterThanOrEqual(0);
  expect(warningBox!.x + warningBox!.width).toBeLessThanOrEqual(390.5);
  await expect(page.locator('#headerStopButton')).toBeVisible();
  await expect(page.locator('#headerStopButton')).toHaveAttribute(
    'aria-label',
    'Завершить игру',
  );

  const warningAxe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(warningAxe.violations).toEqual([]);

  await waitForStatus(page, 'danger', 7_000);
  await expectNoHorizontalOverflow(page);
  const dangerBox = await page.locator('.alert-board').boundingBox();
  expect(dangerBox).not.toBeNull();
  expect(dangerBox!.x).toBeGreaterThanOrEqual(0);
  expect(dangerBox!.x + dangerBox!.width).toBeLessThanOrEqual(390.5);

  const dangerAxe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(dangerAxe.violations).toEqual([]);

  const beforeStop = await readState(page);
  const cuesBeforeStop = voiceCues(beforeStop.log).length;
  const signalsBeforeStop = signalEvents(beforeStop.log);
  expect(beforeStop.signalPlaying).toBe(true);
  expect(signalsBeforeStop.starts).toHaveLength(1);
  expect(signalsBeforeStop.stops).toHaveLength(0);
  await page.locator('#headerStopButton').click();
  await waitForStatus(page, 'stopped');
  await expect(page.locator('#app')).toHaveAttribute('data-tone', 'safe');
  await expect(page.locator('#setupPanel')).toBeVisible();
  await expect(page.locator('#sessionPanel')).toBeHidden();
  await expect(page.locator('#startButton')).toBeEnabled();
  const stopped = await readState(page);
  expect(stopped.snapshot.status).toBe('stopped');
  expect(stopped.snapshot.signalActive).toBe(false);
  expect(stopped.voiceSpeaking).toBe(false);
  expect(stopped.signalPlaying).toBe(false);
  expect(signalEvents(stopped.log).stops).toHaveLength(1);

  // Ждём дольше, чем шли бы напоминания и отбой, если бы таймеры не снялись.
  await page.waitForTimeout(5_400);
  const later = await readState(page);
  expect(later.snapshot.status).toBe('stopped');
  expect(voiceCues(later.log).length).toBe(cuesBeforeStop);
  expect(signalEvents(later.log).starts).toHaveLength(1);
  expect(signalEvents(later.log).stops).toHaveLength(1);
  await expect(page.locator('#app')).toHaveAttribute('data-tone', 'safe');

  expect(errors).toEqual([]);
});

test('PWA: после первой загрузки приложение, реплики Алисы и сигнал доступны без сети', async ({
  page,
  context,
}) => {
  await page.goto(GAME_URL, { waitUntil: 'networkidle' });
  await expect(page.locator('#startButton')).toBeVisible();
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  expect(await page.locator('link[rel="manifest"]').getAttribute('href')).toContain(
    'manifest.webmanifest',
  );

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, {
    timeout: 10_000,
  });

  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#startButton')).toBeVisible();
    await page.waitForFunction(() => Boolean(window.__lavaGame), null, { timeout: 5_000 });

    await page.locator('#testVoice').click();
    await page.waitForFunction(
      () => window.__lavaGame.getState().voiceLoaded &&
        window.__lavaGame.getState().voiceSpeaking,
      null,
      { timeout: 10_000 },
    );
    await expect(page.locator('#setupVoiceStatus')).toHaveText('Алиса говорит…');
    const state = await readState(page);
    expect(state.voiceLoaded).toBe(true);
    expect(voiceCues(state.log).map((cue) => cue.clip)).toEqual(['lava-warning']);
  } finally {
    await context.setOffline(false);
  }
});
