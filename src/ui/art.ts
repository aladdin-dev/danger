export type ArtMode = 'sleeping' | 'listening' | 'happy';

/**
 * Добрый лавовый герой, который спит, пока всё спокойно, слушает Алису во
 * время игры и радуется отбою. Иллюстрация полностью векторная и локальная.
 */
export function lavaHeroArt(mode: ArtMode): string {
  const zzz =
    mode === 'sleeping'
      ? `
        <g class="art__zzz" aria-hidden="true">
          <text class="art__z art__z--1" x="388" y="98">z</text>
          <text class="art__z art__z--2" x="421" y="73">z</text>
          <text class="art__z art__z--3" x="448" y="46">z</text>
        </g>`
      : '';

  const soundWaves =
    mode === 'listening'
      ? `
        <g class="art__waves" aria-hidden="true">
          <path class="art__wave art__wave--1" d="M447 164c22 25 22 67 0 92"/>
          <path class="art__wave art__wave--2" d="M478 146c33 38 33 98 0 136"/>
          <path class="art__wave art__wave--3" d="M509 129c44 51 44 130 0 181"/>
        </g>`
      : '';

  const face =
    mode === 'sleeping'
      ? `
        <g class="art__face art__face--sleeping">
          <path d="M169 224c13 18 35 18 48 0" class="art__line"/>
          <path d="M283 224c13 18 35 18 48 0" class="art__line"/>
          <path d="M238 254c8 10 20 10 28 0" class="art__line art__line--small"/>
        </g>`
      : mode === 'listening'
        ? `
        <g class="art__face art__face--listening">
          <ellipse cx="193" cy="224" rx="18" ry="22" fill="#17372e"/>
          <ellipse cx="307" cy="224" rx="18" ry="22" fill="#17372e"/>
          <circle cx="199" cy="216" r="6.5" fill="#fff8e8"/>
          <circle cx="313" cy="216" r="6.5" fill="#fff8e8"/>
          <circle cx="187" cy="232" r="2.7" fill="#fff8e8" opacity=".75"/>
          <circle cx="301" cy="232" r="2.7" fill="#fff8e8" opacity=".75"/>
          <ellipse cx="250" cy="263" rx="10" ry="12" fill="#17372e"/>
        </g>`
        : `
        <g class="art__face art__face--happy">
          <path d="M169 233c12-20 37-20 49 0" class="art__line"/>
          <path d="M282 233c12-20 37-20 49 0" class="art__line"/>
          <path d="M223 250c8 28 47 28 55 0Z" fill="#17372e" stroke="#17372e" stroke-width="7" stroke-linejoin="round"/>
          <path d="M242 275c7 5 17 5 24 0" fill="none" stroke="#ff9d8a" stroke-width="7" stroke-linecap="round"/>
        </g>`;

  return `
    <svg class="art art--${mode}" viewBox="0 0 560 430" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="lavaBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ffc054"/>
          <stop offset=".52" stop-color="#ff874b"/>
          <stop offset="1" stop-color="#f65b45"/>
        </linearGradient>
        <linearGradient id="artSun" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fff1ae"/>
          <stop offset="1" stop-color="#ffd85e"/>
        </linearGradient>
      </defs>

      <ellipse cx="252" cy="392" rx="194" ry="21" fill="#103c2f" opacity=".17"/>

      <g class="art__scene">
        <circle cx="252" cy="210" r="170" fill="url(#artSun)" stroke="#17372e" stroke-width="7"/>
        <circle cx="252" cy="210" r="145" fill="none" stroke="#17372e" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 15" opacity=".23"/>

        <g class="art__sparks">
          <path class="art__spark art__spark--1" d="M104 95c2 12 8 18 20 20-12 2-18 8-20 20-2-12-8-18-20-20 12-2 18-8 20-20Z" fill="#ff6b4a" stroke="#17372e" stroke-width="4" stroke-linejoin="round"/>
          <path class="art__spark art__spark--2" d="M470 220c1.5 9 6 13.5 15 15-9 1.5-13.5 6-15 15-1.5-9-6-13.5-15-15 9-1.5 13.5-6 15-15Z" fill="#fff8e8" stroke="#17372e" stroke-width="3.5" stroke-linejoin="round"/>
          <path class="art__spark art__spark--3" d="M369 90c1.6 10 6.4 14.8 16.4 16.4-10 1.6-14.8 6.4-16.4 16.4-1.6-10-6.4-14.8-16.4-16.4 10-1.6 14.8-6.4 16.4-16.4Z" fill="#fff8e8" stroke="#17372e" stroke-width="3.5" stroke-linejoin="round"/>
          <circle cx="88" cy="266" r="8" fill="#17372e" opacity=".85"/>
          <circle cx="435" cy="330" r="7" fill="#ff6b4a" stroke="#17372e" stroke-width="3.5"/>
          <circle cx="100" cy="172" r="6" fill="#fff8e8" stroke="#17372e" stroke-width="3.5"/>
        </g>

        ${soundWaves}

        <g class="art__cushion">
          <path d="M107 326c-9-13-2-25 16-29 9-19 28-22 44-14l165-1c19-9 38-5 47 14 20 4 27 17 18 32l-8 26c-7 19-27 25-49 20-73 12-158 12-226 1-26 6-48-4-53-25Z" fill="#55cdb8" stroke="#17372e" stroke-width="7" stroke-linejoin="round"/>
          <path d="M150 334c68 12 138 12 204 1" fill="none" stroke="#9aefdb" stroke-width="7" stroke-linecap="round" opacity=".75"/>
          <circle cx="118" cy="347" r="9" fill="#ffd95a" stroke="#17372e" stroke-width="4"/>
          <circle cx="386" cy="347" r="9" fill="#ffd95a" stroke="#17372e" stroke-width="4"/>
        </g>

        <g class="art__creature">
          <path d="M250 150c-15-24-5-50 1-72 5-18 12-29 17-38 16 22 29 38 26 61 7 13 7 32-4 49Z" fill="#ffd95a" stroke="#17372e" stroke-width="7" stroke-linejoin="round"/>
          <path d="M257 138c-5-14 0-26 7-39 7 15 11 25 6 39Z" fill="#ff6b4a"/>

          <path d="M118 286c-21-29-14-71 18-95 8-54 60-92 114-64 53-28 108 10 115 64 33 24 39 67 18 95 6 37-35 57-80 43-27 17-80 17-108 0-43 14-83-6-77-43Z" fill="url(#lavaBody)" stroke="#17372e" stroke-width="8" stroke-linejoin="round"/>
          <path d="M144 205c9-25 29-40 55-43" fill="none" stroke="#ffe384" stroke-width="10" stroke-linecap="round" opacity=".85"/>
          <path d="M141 305c32 22 186 22 224-3" fill="none" stroke="#d43f35" stroke-width="8" stroke-linecap="round" opacity=".28"/>

          <circle cx="155" cy="255" r="15" fill="#ff9f86" opacity=".58"/>
          <circle cx="345" cy="255" r="15" fill="#ff9f86" opacity=".58"/>

          ${face}
        </g>

        ${zzz}
      </g>
    </svg>`;
}
