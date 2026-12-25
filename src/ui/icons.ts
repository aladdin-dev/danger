/** Небольшие встроенные SVG-иконки: приложение остаётся полностью автономным. */

export function brandMark(): string {
  return `
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <rect x="1.5" y="1.5" width="45" height="45" rx="15" fill="#153a2f"/>
      <path d="M25 8c1.7 5.3 8.2 8 8.2 15.6A9.8 9.8 0 0 1 23.5 33.6 9.7 9.7 0 0 1 13.8 24c0-4.3 2.4-7.2 5-10.2 1.7 2.4 2.6 4.1 2.6 6.4C23.6 17.2 23.1 12 25 8Z" fill="#ffd95a"/>
      <path d="M24 21.4c1.2 3 4.4 4.5 4.4 8.2a4.4 4.4 0 1 1-8.8 0c0-2.4 1.6-4 3-6 .4.9.8 1.5 1.4 2.1.1-1.5-.5-2.8 0-4.3Z" fill="#ff6b3d"/>
    </svg>`;
}

export function playIcon(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8 5.4v13.2a1 1 0 0 0 1.55.83l9.1-6.6a1 1 0 0 0 0-1.66l-9.1-6.6A1 1 0 0 0 8 5.4Z" fill="currentColor"/>
    </svg>`;
}

export function waveBars(): string {
  return '<span class="wave-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
}

export function stopIcon(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="6" y="6" width="12" height="12" rx="2.4" fill="currentColor"/>
    </svg>`;
}

export function speakerIcon(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 9.2h3.4L12 5.5a.8.8 0 0 1 1.3.62v11.76a.8.8 0 0 1-1.3.62l-4.6-3.7H4a1 1 0 0 1-1-1v-3.6a1 1 0 0 1 1-1Z" fill="currentColor"/>
      <path d="M16 9c1.1 1.6 1.1 4.4 0 6M18.8 6.2c2.8 3.2 2.8 8.4 0 11.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
}

export function flameIcon(): string {
  return `
    <svg viewBox="0 0 56 56" aria-hidden="true" focusable="false">
      <path d="M29 5c1.8 8 13 12.5 13 25.4A14.5 14.5 0 0 1 27.6 45 14.1 14.1 0 0 1 13.5 30.8c0-5.2 2.7-8.6 6.2-12.8 2.2 3.1 3.4 5.4 3.4 8.5C25.3 19.6 26.1 11 29 5Z" fill="#ff6b3d" stroke="#173b30" stroke-width="3.4" stroke-linejoin="round"/>
      <path d="M28.5 24.5c1.5 4.2 5.5 6 5.5 11a5.7 5.7 0 1 1-11.4 0c0-3.1 2-5 3.6-7.6.6 1.3 1.1 2 2 2.8.1-2-.5-3.8.3-6.2Z" fill="#ffd95a" stroke="#173b30" stroke-width="2.8" stroke-linejoin="round"/>
    </svg>`;
}

export function rocksIcon(): string {
  return `
    <svg viewBox="0 0 56 56" aria-hidden="true" focusable="false">
      <path d="M10 20.5c0-5.7 4.4-10.2 10.1-10.2 3.3-5.2 12.9-5.6 16.5.6 6.3.3 10.6 4.2 10.6 9.6 0 2.3-1 4.2-2.8 5.4H12.8c-2-1.3-2.8-3.1-2.8-5.4Z" fill="#d9f1ff" stroke="#173b30" stroke-width="3.3" stroke-linejoin="round"/>
      <path d="m15.5 29.6 8.6 1.4 3.1 10.3-9.4 4.4-6.6-7 4.3-9.1Z" fill="#ffb84d" stroke="#173b30" stroke-width="3.1" stroke-linejoin="round"/>
      <path d="m37.7 28.7 9 4.7-2.2 10.1-10.2 1.4-3.5-9.5 6.9-6.7Z" fill="#ffd95a" stroke="#173b30" stroke-width="3.1" stroke-linejoin="round"/>
      <path d="m27.1 42.4 4.3 3.4-2.4 5.4-6.5-1.1 4.6-7.7Z" fill="#ff8950" stroke="#173b30" stroke-width="2.8" stroke-linejoin="round"/>
    </svg>`;
}

export function slidersIcon(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 7h6m4 0h6M4 17h2m4 0h10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="12" cy="7" r="2.3" fill="currentColor"/>
      <circle cx="8" cy="17" r="2.3" fill="currentColor"/>
    </svg>`;
}

export function checkIcon(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="m5 12.5 4.4 4.3L19 6.9" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
}

export function sparkIcon(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 2.5c.7 5.4 3.6 8.3 9 9-5.4.7-8.3 3.6-9 9-.7-5.4-3.6-8.3-9-9 5.4-.7 8.3-3.6 9-9Z" fill="currentColor"/>
    </svg>`;
}

export function listIcon(): string {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8 7h11M8 12h11M8 17h11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="4" cy="7" r="1.4" fill="currentColor"/><circle cx="4" cy="12" r="1.4" fill="currentColor"/><circle cx="4" cy="17" r="1.4" fill="currentColor"/>
    </svg>`;
}
