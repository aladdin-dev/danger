import type { GameSettings } from '../game/types';
import { intervalPhrase, pluralSeconds } from './copy';
import {
  flameIcon,
  rocksIcon,
  slidersIcon,
  speakerIcon,
  stopIcon,
} from './icons';

export function setupPanelMarkup(settings: GameSettings): string {
  const chance = settings.overlapChancePercent;
  return `
    <div class="panel__header">
      <span class="panel__icon">${slidersIcon()}</span>
      <div>
        <p class="panel__eyebrow">Подготовка</p>
        <h2 id="settingsTitle">Настройки игры</h2>
      </div>
    </div>
    <form id="settingsForm" class="settings-form" novalidate>
      <fieldset class="settings-group">
        <legend><span class="settings-step">1</span><span>Когда ждать опасность</span></legend>
        <p class="settings-hint" id="intervalHint">Случайная пауза до первой опасности и после каждого отбоя. Сразу после старта опасность не начнётся. Сигнал-зумер включается за 2 секунды до предупреждения.</p>
        <div class="range-fields">
          <div class="field">
            <label class="field__label" for="intervalMin">От</label>
            <div class="number-input">
              <input id="intervalMin" data-setting="intervalMinSec" name="intervalMinSec" type="number" inputmode="numeric" min="5" max="600" step="1" value="${settings.intervalMinSec}" aria-describedby="error-intervalMinSec">
              <span class="number-input__unit" aria-hidden="true">сек</span>
            </div>
            <p class="field-error" id="error-intervalMinSec" data-error-for="intervalMinSec" hidden></p>
          </div>
          <span class="range-dash" aria-hidden="true">—</span>
          <div class="field">
            <label class="field__label" for="intervalMax">До</label>
            <div class="number-input">
              <input id="intervalMax" data-setting="intervalMaxSec" name="intervalMaxSec" type="number" inputmode="numeric" min="5" max="600" step="1" value="${settings.intervalMaxSec}" aria-describedby="error-intervalMaxSec">
              <span class="number-input__unit" aria-hidden="true">сек</span>
            </div>
            <p class="field-error" id="error-intervalMaxSec" data-error-for="intervalMaxSec" hidden></p>
          </div>
        </div>
      </fieldset>

      <fieldset class="settings-group">
        <legend><span class="settings-step">2</span><span>Сколько длится опасность</span></legend>
        <p class="settings-hint">Точное время после слов «…два, один». Пятисекундный отсчёт в него не входит.</p>
        <div class="duration-list">
          <div class="duration-item">
            <div class="duration-row">
              <span class="duration-row__icon duration-row__icon--lava">${flameIcon()}</span>
              <label class="duration-row__name" for="lavaDuration">Пол — это лава</label>
              <div class="number-input number-input--compact">
                <input id="lavaDuration" data-setting="lavaDurationSec" name="lavaDurationSec" type="number" inputmode="numeric" min="8" max="300" step="1" value="${settings.lavaDurationSec}" aria-describedby="error-lavaDurationSec">
                <span class="number-input__unit" aria-hidden="true">сек</span>
              </div>
            </div>
            <p class="field-error" id="error-lavaDurationSec" data-error-for="lavaDurationSec" hidden></p>
          </div>
          <div class="duration-item">
            <div class="duration-row">
              <span class="duration-row__icon duration-row__icon--rocks">${rocksIcon()}</span>
              <label class="duration-row__name" for="rocksDuration">С неба сыпятся камни</label>
              <div class="number-input number-input--compact">
                <input id="rocksDuration" data-setting="rocksDurationSec" name="rocksDurationSec" type="number" inputmode="numeric" min="8" max="300" step="1" value="${settings.rocksDurationSec}" aria-describedby="error-rocksDurationSec">
                <span class="number-input__unit" aria-hidden="true">сек</span>
              </div>
            </div>
            <p class="field-error" id="error-rocksDurationSec" data-error-for="rocksDurationSec" hidden></p>
          </div>
        </div>
      </fieldset>

      <fieldset class="settings-group settings-group--overlap">
        <legend><span class="settings-step">3</span><span>Внезапное наложение</span></legend>
        <div class="overlap-head">
          <label for="overlapChance">Как часто вторая опасность присоединяется к первой</label>
          <output id="overlapOutput" for="overlapChance">${chance}%</output>
        </div>
        <input id="overlapChance" data-setting="overlapChancePercent" name="overlapChancePercent" class="overlap-range" type="range" min="0" max="100" step="5" value="${chance}" style="--range-progress:${chance}%" aria-describedby="overlapHelp error-overlapChancePercent">
        <div class="overlap-scale" aria-hidden="true"><span>Никогда</span><span>Иногда</span><span>Всегда</span></div>
        <p class="settings-hint settings-hint--overlap" id="overlapHelp">Вторая опасность добавит свои секунды к общей. Отбой и выключение сигнала — сразу для обеих.</p>
        <p class="field-error" id="error-overlapChancePercent" data-error-for="overlapChancePercent" hidden></p>
      </fieldset>

      <p class="form-alert" id="formError" role="alert" hidden>Поправьте выделенные поля — и можно начинать.</p>

      <div class="panel__actions">
        <button id="testVoice" type="button" class="btn btn--ghost" data-action="test-voice">${speakerIcon()}<span>Проверить голос Алисы</span></button>
        <p class="voice-status" id="setupVoiceStatus" role="status" aria-live="polite">Голос и сигнал включатся после нажатия «Начать игру».</p>
      </div>
      <button type="submit" class="sr-only" tabindex="-1" aria-hidden="true">Начать игру</button>
    </form>`;
}

function overlapWord(chance: number): string {
  if (chance === 0) return 'Выключено';
  if (chance === 100) return 'Всегда';
  if (chance <= 30) return 'Редко';
  if (chance <= 60) return 'Иногда';
  return 'Часто';
}

export function sessionPanelMarkup(settings: GameSettings): string {
  return `
    <div class="session-live"><span class="session-live__dot"></span>Игра идёт</div>
    <h2 id="sessionTitle">Алиса на посту</h2>
    <p class="session-lead">Слушай сигнал и голос Алисы, поглядывай на цвет экрана: зелёный — можно играть, красный — пора прятаться.</p>
    <p class="wake-note" id="wakeNote" hidden>Экран не погаснет, пока идёт игра.</p>
    <div class="session-facts">
      <div class="fact">
        <span class="fact__label">Следующая опасность</span>
        <span class="fact__value">По таймеру</span>
        <span class="fact__hint">Случайная пауза ${intervalPhrase(settings.intervalMinSec, settings.intervalMaxSec)} после отбоя. Первая — не сразу.</span>
      </div>
      <div class="fact">
        <span class="fact__label">Пол — это лава</span>
        <span class="fact__value">${settings.lavaDurationSec} ${pluralSeconds(settings.lavaDurationSec)}</span>
        <span class="fact__hint">после 5 секунд на подготовку</span>
      </div>
      <div class="fact">
        <span class="fact__label">Звуковой сигнал</span>
        <span class="fact__value">Игрушечный зумер</span>
        <span class="fact__hint">За 2 секунды до предупреждения. Звучит всю опасность и выключается при отбое. При наложении остаётся один.</span>
      </div>
      <div class="fact">
        <span class="fact__label">С неба сыпятся камни</span>
        <span class="fact__value">${settings.rocksDurationSec} ${pluralSeconds(settings.rocksDurationSec)}</span>
        <span class="fact__hint">после 5 секунд на подготовку</span>
      </div>
      <div class="fact">
        <span class="fact__label">Вторая опасность</span>
        <span class="fact__value">${overlapWord(settings.overlapChancePercent)}</span>
        <span class="fact__hint">Вероятность ${settings.overlapChancePercent}% · вторая добавит время, отбой — для обеих.</span>
      </div>
    </div>
    <div class="session-controls">
      <button id="sessionStopButton" type="button" class="btn btn--stop-panel" data-action="stop">${stopIcon()}<span>Завершить игру</span></button>
      <p class="safety-note">Взрослым: уберите хрупкие и острые предметы, играйте под присмотром.</p>
    </div>`;
}
