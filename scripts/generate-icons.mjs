import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iconsDir = path.join(root, 'public', 'icons');
await mkdir(iconsDir, { recursive: true });

function iconSvg(size, maskable = false) {
  const inner = maskable
    ? '<g transform="translate(256 256) scale(0.8) translate(-256 -256)">'
    : '<g>';

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#225846"/>
          <stop offset="1" stop-color="#102c24"/>
        </linearGradient>
        <radialGradient id="sun" cx="42%" cy="34%" r="76%">
          <stop offset="0" stop-color="#fff1a5"/>
          <stop offset="0.62" stop-color="#ffd95a"/>
          <stop offset="1" stop-color="#f9bd46"/>
        </radialGradient>
      </defs>
      <rect width="512" height="512" fill="url(#bg)"/>
      ${inner}
        <circle cx="256" cy="262" r="183" fill="url(#sun)"/>
        <circle cx="256" cy="262" r="196" fill="none" stroke="#ffd95a" stroke-width="5" stroke-dasharray="2 22" stroke-linecap="round" opacity=".48"/>
        <g transform="translate(25.6 56.3) scale(9.6)">
          <path d="M25 8c1.7 5.3 8.2 8 8.2 15.6A9.8 9.8 0 0 1 23.5 33.6 9.7 9.7 0 0 1 13.8 24c0-4.3 2.4-7.2 5-10.2 1.7 2.4 2.6 4.1 2.6 6.4C23.6 17.2 23.1 12 25 8Z" fill="#f15a3d" stroke="#17372e" stroke-width="2" stroke-linejoin="round"/>
          <path d="M24 21.4c1.2 3 4.4 4.5 4.4 8.2a4.4 4.4 0 1 1-8.8 0c0-2.4 1.6-4 3-6 .4.9.8 1.5 1.4 2.1.1-1.5-.5-2.8 0-4.3Z" fill="#ffe172" stroke="#17372e" stroke-width="1.35" stroke-linejoin="round"/>
        </g>
        <path d="M93 104c2.3 13.4 9 20.1 22.4 22.4-13.4 2.3-20.1 9-22.4 22.4-2.3-13.4-9-20.1-22.4-22.4 13.4-2.3 20.1-9 22.4-22.4Z" fill="#ffd95a" stroke="#17372e" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="428" cy="122" r="11" fill="#ff8459" stroke="#17372e" stroke-width="4"/>
        <circle cx="415" cy="405" r="8" fill="#ffd95a"/>
        <circle cx="92" cy="380" r="7" fill="#77deb7"/>
        <path d="M106 421c26-20 47-19 65 2s38 20 63-1 38-20 61 0" fill="none" stroke="#8eedba" stroke-width="8" stroke-linecap="round" opacity=".7"/>
      </g>
    </svg>`;
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ deviceScaleFactor: 1 });

const jobs = [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, false],
];

for (const [name, size, maskable] of jobs) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<!doctype html><html><head><style>html,body{margin:0;padding:0;background:#17372e}svg{display:block;width:${size}px;height:${size}px}</style></head><body>${iconSvg(size, maskable)}</body></html>`,
  );
  await page.screenshot({
    path: path.join(iconsDir, name),
    clip: { x: 0, y: 0, width: size, height: size },
  });
  console.log(`Создана иконка ${name} (${size}×${size})`);
}

await browser.close();
