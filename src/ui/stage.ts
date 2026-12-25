import {
  TIMING,
  type GameSettings,
  type HazardKind,
  type Snapshot,
} from '../game/types';
import { lavaHeroArt, type ArtMode } from './art';
import {
  BOTH_CLEARED_LEAD,
  BOTH_DANGER_KICKER,
  BOTH_HEADLINE,
  HAZARD_COPY,
  intervalPhrase,
  pluralSeconds,
  secondsCountdownLabel,
} from './copy';
import {
  flameIcon,
  playIcon,
  rocksIcon,
  sparkIcon,
  speakerIcon,
  waveBars,
} from './icons';

function hazardIcon(kind: HazardKind): string {
  return kind === 'lava' ? flameIcon() : rocksIcon();
}

function alertTitleHtml(title: string): string {
  // Не оставляем тире на конце строки: первая часть всегда идёт одной строкой.
  return title === HAZARD_COPY.lava.title ? 'Пол — это<br />лава!' : title;
}

function ruleCard(kind: HazardKind): string {
  const copy = HAZARD_COPY[kind];
  return `
    <article class="rule-card rule-card--${kind}">
      <div class="rule-card__icon">${hazardIcon(kind)}</div>
      <div class="rule-card__body">
        <span class="rule-card__tag">Если Алиса скажет</span>
        <h2 class="rule-card__title">${copy.title}</h2>
        <p class="rule-card__text">${copy.shortRule}</p>
      </div>
    </article>`;
}

function rulesGrid(): string {
  return `
    <div class="rules-grid" role="group" aria-label="Правила игры">
      ${ruleCard('lava')}
      ${ruleCard('rocks')}
    </div>`;
}

function safetyNote(): string {
  return `
    <p class="stage__safety">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3 4.8 5.8v5.7c0 4.4 3 8.2 7.2 9.5 4.2-1.3 7.2-5.1 7.2-9.5V5.8L12 3Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m8.8 11.8 2.2 2.2 4.2-4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <span>Играйте под присмотром взрослого. Уберите хрупкие и острые предметы подальше.</span>
    </p>`;
}

function stoppedMarkup(settings: GameSettings): string {
  return `
    <div class="stage__inner stage__inner--start">
      <div class="hero hero--start">
        <div class="hero__copy">
          <p class="eyebrow">
            <span class="eyebrow__spark">${sparkIcon()}</span>
            Голосовая игра для детей 3–7 лет
          </p>
          <h1 class="hero__title" id="startTitle">Пол — это<br /><span class="marker">лава!</span></h1>
          <p class="hero__lead">Игрушечный зумер позовёт, а Алиса предупредит об опасности. Слушай сигнал и голос, быстро прячься — и не трогай пол, пока всё не стихнет.</p>
          <div class="hero__actions">
            <button id="startButton" type="button" class="btn btn--primary btn--xl" data-action="start">
              <span class="btn__spinner" aria-hidden="true"></span>
              <span class="btn__icon">${playIcon()}</span>
              <span class="btn__label">Начать игру</span>
            </button>
            <p class="hero__hint" id="firstHazardHint">Первая опасность — не сразу, а через ${intervalPhrase(settings.intervalMinSec, settings.intervalMaxSec)}. Включите звук.</p>
          </div>
          <p class="hero__error" id="startError" role="alert" hidden></p>
          <ul class="quick-facts" aria-label="Что важно знать">
            <li class="quick-fact"><b>2 сек</b><span>сигнал-зумер перед предупреждением</span></li>
            <li class="quick-fact"><b>5 сек</b><span>на подготовку</span></li>
            <li class="quick-fact"><b>3 сек</b><span>между напоминаниями «Опасность!»</span></li>
            <li class="quick-fact"><b>Алиса</b><span>подскажет голосом</span></li>
          </ul>
        </div>
        <div class="hero__art" aria-hidden="true">
          ${lavaHeroArt('sleeping')}
          <span class="art-caption">Тс-с-с… пол спит</span>
        </div>
      </div>
      ${rulesGrid()}
      ${safetyNote()}
    </div>`;
}

function clearedSummary(kinds: HazardKind[]): { lead: string; art: ArtMode; caption: string } {
  if (kinds.length >= 2) {
    return { lead: BOTH_CLEARED_LEAD, art: 'happy', caption: 'Ура! Ты справился!' };
  }
  const kind = kinds[0] ?? 'lava';
  return {
    lead: HAZARD_COPY[kind].clearedLead,
    art: 'happy',
    caption: 'Ура! Ты справился!',
  };
}

function calmMarkup(snapshot: Snapshot, now: number): string {
  const cleared = snapshot.lastCleared;
  const recent = cleared !== null && now - cleared.at < TIMING.clearedBannerMs;

  if (recent && cleared) {
    const summary = clearedSummary(cleared.kinds);
    return `
      <div class="stage__inner stage__inner--calm">
        <div class="hero hero--calm">
          <div class="hero__copy">
            <p class="status-pill status-pill--safe"><span class="status-pill__dot"></span>Можно выдохнуть</p>
            <h1 class="hero__title hero__title--calm" id="calmTitle">Опасность <span class="marker marker--soft">миновала!</span></h1>
            <p class="hero__lead">${summary.lead}</p>
            <p class="calm-note">Слушай сигнал и Алису — следующая опасность уже ждёт своего часа.</p>
            <div class="listen-callout">
              ${waveBars()}
              <span>Алиса на связи</span>
            </div>
          </div>
          <div class="hero__art" aria-hidden="true">
            ${lavaHeroArt(summary.art)}
            <span class="art-caption">${summary.caption}</span>
          </div>
        </div>
        ${rulesGrid()}
        ${safetyNote()}
      </div>`;
  }

  return `
    <div class="stage__inner stage__inner--calm">
      <div class="hero hero--calm">
        <div class="hero__copy">
          <p class="status-pill status-pill--safe"><span class="status-pill__dot"></span>Сейчас безопасно</p>
          <h1 class="hero__title hero__title--calm" id="calmTitle">Всё <span class="marker">спокойно</span></h1>
          <p class="hero__lead">Можно играть и веселиться. Но не расслабляйся: скоро может прозвучать сигнал, а за ним — голос Алисы!</p>
          <div class="listen-callout">
            ${waveBars()}
            <span>Слушай сигнал и голос Алисы</span>
          </div>
        </div>
        <div class="hero__art" aria-hidden="true">
          ${lavaHeroArt('listening')}
          <span class="art-caption">Слушаю…</span>
        </div>
      </div>
      ${rulesGrid()}
      ${safetyNote()}
    </div>`;
}

function warningMarkup(snapshot: Snapshot, now: number): string {
  const pending = snapshot.hazards.find((hazard) => hazard.state === 'warning');
  if (!pending) return '';

  const copy = HAZARD_COPY[pending.kind];
  const seconds = Math.min(
    5,
    Math.max(1, Math.ceil(((pending.warningEndsAt ?? now) - now) / 1000)),
  );

  return `
    <div class="alert-board alert-board--warning alert-board--${pending.kind}">
      <div class="alert-board__stripes" aria-hidden="true"></div>
      <div class="alert-board__top">
        <span class="status-badge status-badge--danger"><span class="status-badge__dot"></span>Приготовься!</span>
        <span class="voice-chip">${speakerIcon()}<span>Алиса предупреждает</span></span>
      </div>
      <div class="warning-grid">
        <div class="warning-copy">
          <p class="alert-kicker">Успей подготовиться!</p>
          <h1 class="alert-title" id="alertTitle">${alertTitleHtml(copy.title)}</h1>
          <p class="alert-instruction">${copy.warningInstruction}</p>
        </div>
        <div class="countdown-dial" role="img" aria-label="Осталось ${secondsCountdownLabel(seconds)}">
          <svg class="countdown-dial__ring" viewBox="0 0 200 200" aria-hidden="true">
            <circle class="ring-bg" cx="100" cy="100" r="86"/>
            <circle class="ring-fg" data-countdown-ring cx="100" cy="100" r="86" pathLength="100" transform="rotate(-90 100 100)"/>
          </svg>
          <div class="countdown-dial__content">
            <span class="countdown-dial__label">Успей!</span>
            <span class="countdown-dial__number" data-countdown-number>${seconds}</span>
            <span class="countdown-dial__unit" data-countdown-unit>${pluralSeconds(seconds)}</span>
          </div>
        </div>
      </div>
      <div class="alert-board__footer">
        ${waveBars()}
        <span>«${copy.voiceWarning}»</span>
      </div>
    </div>`;
}

function activeHazardCard(kind: HazardKind, added: boolean): string {
  const copy = HAZARD_COPY[kind];
  return `
    <article class="hazard-card hazard-card--${kind}" data-hazard-active="${kind}">
      <span class="hazard-card__icon">${hazardIcon(kind)}</span>
      <div class="hazard-card__body">
        <span class="hazard-card__name">${copy.name}${added ? ' · добавилась' : ''}</span>
        <h2>${copy.cardTitle}</h2>
        <p>${copy.activeInstruction}</p>
      </div>
    </article>`;
}

function incomingHazardCard(kind: HazardKind, seconds: number): string {
  const copy = HAZARD_COPY[kind];
  return `
    <article class="hazard-card hazard-card--incoming hazard-card--${kind}" data-hazard-pending="${kind}">
      <span class="hazard-card__icon">${hazardIcon(kind)}</span>
      <div class="hazard-card__body">
        <span class="hazard-card__name">Новое испытание!</span>
        <h2>${copy.title}</h2>
        <p>${copy.warningInstruction}</p>
      </div>
      <div class="mini-countdown" aria-hidden="true">
        <span class="mini-countdown__number" data-countdown-number>${seconds}</span>
        <span class="mini-countdown__unit" data-countdown-unit>${pluralSeconds(seconds)}</span>
      </div>
    </article>`;
}

function addDurationLabel(addedMs: number): string {
  const seconds = Math.max(0, Math.round(addedMs / 1000));
  return `+${seconds} ${pluralSeconds(seconds)}`;
}

function dangerMarkup(snapshot: Snapshot, now: number): string {
  const active = snapshot.hazards.filter((hazard) => hazard.state === 'active');
  const pending = snapshot.hazards.find((hazard) => hazard.state === 'warning') ?? null;
  const activeKinds = active.map((hazard) => hazard.kind);
  const both = activeKinds.length >= 2;
  const primaryKind = activeKinds[0] ?? 'lava';

  const headline = both ? BOTH_HEADLINE : HAZARD_COPY[primaryKind].title;
  const kicker = both ? BOTH_DANGER_KICKER : HAZARD_COPY[primaryKind].activeKicker;

  const remainingMs = Math.max(0, (snapshot.endsAt ?? now) - now);
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const totalMs = active.reduce((sum, hazard) => {
    const settings = snapshot.settings;
    if (!settings) return sum;
    return (
      sum +
      (hazard.kind === 'lava' ? settings.lavaDurationSec : settings.rocksDurationSec) * 1000
    );
  }, 0);
  const ratio = totalMs > 0 ? Math.min(1, Math.max(0, remainingMs / totalMs)) : 0;

  const added = snapshot.lastAdded;
  const addedVisible =
    added !== null && now >= added.at && now - added.at < TIMING.addedBannerMs;

  const pendingSeconds = pending
    ? Math.max(1, Math.ceil(((pending.warningEndsAt ?? now) - now) / 1000))
    : null;

  const cards = [
    ...active.map((hazard) => activeHazardCard(hazard.kind, Boolean(hazard.added))),
    ...(pending && pendingSeconds !== null
      ? [incomingHazardCard(pending.kind, pendingSeconds)]
      : []),
  ].join('');

  return `
    <div class="alert-board alert-board--danger">
      <div class="alert-board__stripes" aria-hidden="true"></div>
      <div class="alert-board__top">
        <span class="status-badge status-badge--danger"><span class="status-badge__dot status-badge__dot--pulse"></span>Опасность!</span>
        <span class="voice-chip">${speakerIcon()}<span>Алиса на связи</span></span>
      </div>
      <div class="danger-heading">
        <p class="alert-kicker">${kicker}</p>
        <h1 class="alert-title" id="alertTitle">${alertTitleHtml(headline)}</h1>
      </div>
      <div class="hazard-cards">
        ${cards}
      </div>
      <div class="danger-timer" aria-hidden="true">
        <div class="danger-timer__top">
          <span class="danger-timer__label">Опасность закончится через</span>
          <span class="added-badge" data-added-banner ${addedVisible ? '' : 'hidden'}>${
            added ? addDurationLabel(added.addedMs) : ''
          }</span>
        </div>
        <div class="danger-timer__value">
          <span class="danger-timer__number" data-timer-number>${seconds}</span>
          <span class="danger-timer__unit" data-timer-unit>${pluralSeconds(seconds)}</span>
        </div>
        <div class="danger-timer__track"><div class="danger-timer__fill" data-timer-bar style="transform:scaleX(${ratio.toFixed(4)})"></div></div>
      </div>
      <div class="alert-board__footer">
        ${waveBars()}
        <span>${
          pending
            ? 'Новая опасность! Слушай Алису — она называет её и ведёт отсчёт.'
            : 'Алиса повторяет «Опасность!» каждые 3 секунды'
        }</span>
      </div>
    </div>`;
}

/**
 * Ключ представления: если он не изменился, main.ts обновляет только числа
 * таймеров, не перерисовывая разметку и не сбрасывая CSS-анимации.
 */
export function stageViewKey(
  snapshot: Snapshot,
  now: number,
  stoppedSettings: GameSettings,
): string {
  void stoppedSettings;
  switch (snapshot.status) {
    case 'stopped':
      return 'stopped';
    case 'calm': {
      const cleared = snapshot.lastCleared;
      const recent = cleared !== null && now - cleared.at < TIMING.clearedBannerMs;
      return recent && cleared ? `cleared:${cleared.kinds.join('+')}` : 'calm';
    }
    case 'warning': {
      const pending = snapshot.hazards.find((hazard) => hazard.state === 'warning');
      return `warning:${pending?.kind ?? 'none'}`;
    }
    case 'danger': {
      const activeKinds = snapshot.hazards
        .filter((hazard) => hazard.state === 'active')
        .map((hazard) => hazard.kind)
        .join('+');
      const pending = snapshot.hazards.find((hazard) => hazard.state === 'warning');
      return `danger:${activeKinds}:pending=${pending?.kind ?? '-'}:added=${snapshot.lastAdded?.at ?? '-'}`;
    }
  }
}

export function renderStageHtml(
  snapshot: Snapshot,
  now: number,
  stoppedSettings: GameSettings,
): string {
  switch (snapshot.status) {
    case 'stopped':
      return stoppedMarkup(stoppedSettings);
    case 'calm':
      return calmMarkup(snapshot, now);
    case 'warning':
      return warningMarkup(snapshot, now);
    case 'danger':
      return dangerMarkup(snapshot, now);
  }
}
