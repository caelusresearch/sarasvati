// Draws the Chrome extension's icons from online/favicon.svg, white on the brand's dark blue.
// They are tracked in extension/icons/, so run this only if the symbol changes:
//
//   npm install --no-save playwright && node scripts/extension_icons.js
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const symbol = fs.readFileSync(path.join(root, 'online', 'favicon.svg'), 'utf8').replace(/<style>.*?<\/style>/s, '');

(async () => {
  const browser = await chromium.launch();
  for (const size of [16, 32, 48, 128]) {
    // The store asks for a margin of 16 px around the 128 px icon.
    const margin = size === 128 ? 16 : 0, side = size - 2 * margin;
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>body{margin:${margin}px}div{width:${side}px;height:${side}px;padding:${side * 0.08}px;
      box-sizing:border-box;border-radius:${side * 0.18}px;background:#070d59}svg{display:block;width:100%;height:100%;fill:#fff}</style><div>${symbol}</div>`);
    await page.screenshot({ path: path.join(root, 'extension', 'icons', size + '.png'), omitBackground: true });
  }
  await browser.close();
})();
