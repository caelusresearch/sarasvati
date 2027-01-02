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
  async function heightOf(d) {
    const page = await browser.newPage();
    await page.setContent(`<svg><path d="${d}"/></svg>`);
    const height = await page.evaluate(() => document.querySelector('path').getBBox().height);
    await page.close();
    return height;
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
  // While a keyboard is on, its letter from the popup sits at the lower right of the lotus, like a
  // subscript. There is no room for the ripples under the lotus then, nor for dots behind the letter.
  const popup = fs.readFileSync(path.join(root, 'extension', 'popup.html'), 'utf8');
  const at = (dot, name) => Number(dot.match(new RegExp(` ${name}="([^"]+)"`))[1]);
  const lotus = small.match(/<circle [^>]*>/g).filter((dot) => at(dot, 'cy') < 76);
  for (const id of ['bharati', 'sharada']) {
    const letter = popup.match(new RegExp(`value="${id}"><svg.*?<path d="([^"]+)"`))[1];
    // The path is centred on (15, 12) by its drawn shape. These heights are
    // whole pixels at 32 px, the size sharp screens use, with equal space above and below the letter.
    const height = await heightOf(letter);
    const letterHeight = id === 'bharati' ? 4 : 5;
    for (const [theme, color, back] of [['light', '#070d59', '#fff'], ['dark', '#b4c2f4', 'none']]) {
      const inset = theme === 'light' ? 1 : 0;
      const scale = 14 / 104;
      const far = (dot, name) => inset + (at(dot, name) + 2 + at(dot, 'r')) * scale;
      // Dots that the rectangle would cut are left out whole.
      const petals = lotus.filter((dot) => far(dot, 'cx') < 5.6 || far(dot, 'cy') < 7.6).join('');
      const svg = `<svg viewBox="0 0 16 16">
        <rect width="16" height="16" rx="3.5" fill="${back}"/>
        <g fill="${color}" transform="translate(${inset} ${inset}) scale(${scale}) translate(2 2)">${petals}</g>
        <rect x="6.25" y="8.25" width="9.5" height="7.5" rx="2" fill="none" stroke="${color}" stroke-width=".5"/>
        <path fill="${color}" transform="translate(11 12) scale(${letterHeight / height}) translate(-15 -12)" d="${letter}"/></svg>`;
      for (const size of [16, 32, 48]) await draw(`${id}-${theme}`, size, svg);
    }
  }
  await browser.close();
})();
