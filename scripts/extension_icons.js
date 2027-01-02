// Draws the Chrome extension's icons from the lotus in icons/, and from the letters in the popup.
// They are tracked in extension/icons/, so run this only if one of those changes:
//
//   npm install --no-save playwright && node scripts/extension_icons.js
//
// dark-* has no background and is for the toolbar in the dark theme. tile-* is dark blue on a white
// tile, for everywhere else: the light theme, the store and chrome://extensions.
// At 32 px and below both use the bolder lotus, sarasvati-icon-small.svg.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, 'icons', name + '.svg'), 'utf8');

(async () => {
  const browser = await chromium.launch();
  async function draw(name, size, svg, { scheme = 'dark', margin = 0, tile = '' } = {}) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, colorScheme: scheme });
    const side = size - 2 * margin;
    await page.setContent(`<style>body{margin:${margin}px}div{box-sizing:border-box;width:${side}px;height:${side}px;${tile}}svg{display:block;width:100%;height:100%}</style><div>${svg}</div>`);
    await page.screenshot({ path: path.join(root, 'extension', 'icons', `${name}-${size}.png`), omitBackground: true });
    await page.close();
  }
  const tile = (side, padding) => `padding:${side * padding}px;border-radius:${side * 0.22}px;background:#fff`;
  const small = read('sarasvati-icon-small');
  for (const size of [16, 32]) {
    await draw('dark', size, small);
    await draw('tile', size, small, { scheme: 'light', tile: tile(size, 0.1) });
  }
  await draw('dark', 48, read('sarasvati-icon-dark-transparent'));
  await draw('tile', 48, read('sarasvati-icon'), { scheme: 'light', tile: tile(48, 0.14) });
  // The store asks for a margin of 16 px around the 128 px icon.
  await draw('tile', 128, read('sarasvati-icon'), { scheme: 'light', margin: 16, tile: tile(96, 0.14) });
  // The keyboard that is on: its rectangle from the popup in place of the lotus, in the same
  // proportions. Every size has its own whole pixels for the line and the letter's height, so that
  // the lines stay sharp and the space above and below the letter is equal. The path in the popup is
  // centred on (15, 12) by its drawn shape.
  const popup = fs.readFileSync(path.join(root, 'extension', 'popup.html'), 'utf8');
  const sizes = {
    16: { line: 1, bharati: 5, sharada: 7 }, 32: { line: 2, bharati: 10, sharada: 12 }, 48: { line: 2, bharati: 15, sharada: 19 },
  };
  const heights = { bharati: 9.44, sharada: 11.72 };      // of the letters in the popup
  for (const id of ['bharati', 'sharada']) {
    const letter = popup.match(new RegExp(`value="${id}"><svg.*?<path d="([^"]+)"`))[1];
    for (const [theme, color, fill] of [['light', '#070d59', '#fff'], ['dark', '#b4c2f4', 'none']]) {
      for (const size of [16, 32, 48]) {
        const { line, [id]: height } = sizes[size];
        const tall = size * 13 / 16;
        const top = Math.floor((size - tall) / 2);
        await draw(`${id}-${theme}`, size, `<svg viewBox="0 0 ${size} ${size}">
          <rect x="${line / 2}" y="${top + line / 2}" width="${size - line}" height="${tall - line}" rx="${size / 5}" fill="${fill}" stroke="${color}" stroke-width="${line}"/>
          <path fill="${color}" transform="translate(${size / 2} ${top + tall / 2}) scale(${height / heights[id]}) translate(-15 -12)" d="${letter}"/></svg>`);
      }
    }
  }
  await browser.close();
})();
