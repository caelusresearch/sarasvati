// Draws the Chrome extension's icons from the lotus in icons/. They are tracked in
// extension/icons/, so run this only if the lotus changes:
//
//   npm install --no-save playwright && node scripts/extension_icons.js
//
// dark-* has no background and is for the toolbar in the dark theme. tile-* is on a dark tile, for
// everywhere else: the light theme, the store and chrome://extensions.
// At 32 px and below both use the bolder lotus, sarasvati-icon-small.svg.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const read = (name) => fs.readFileSync(path.join(root, 'icons', name + '.svg'), 'utf8');

(async () => {
  const browser = await chromium.launch();
  async function draw(name, size, svg, { margin = 0, tile = '' } = {}) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, colorScheme: 'dark' });
    const side = size - 2 * margin;
    await page.setContent(`<style>body{margin:${margin}px}div{box-sizing:border-box;width:${side}px;height:${side}px;${tile}}svg{display:block;width:100%;height:100%}</style><div>${svg}</div>`);
    await page.screenshot({ path: path.join(root, 'extension', 'icons', `${name}-${size}.png`), omitBackground: true });
    await page.close();
  }
  const small = read('sarasvati-icon-small');
  for (const size of [16, 32]) {
    await draw('dark', size, small);
    // The tile of sarasvati-icon-dark.svg, with the bolder lotus a little larger in it.
    await draw('tile', size, small, { tile: `padding:${size * 0.1}px;border-radius:${size * 0.22}px;background:#17161a` });
  }
  await draw('dark', 48, read('sarasvati-icon-dark-transparent'));
  await draw('tile', 48, read('sarasvati-icon-dark'));
  // The store asks for a margin of 16 px around the 128 px icon.
  await draw('tile', 128, read('sarasvati-icon-dark'), { margin: 16 });
  await browser.close();
})();
