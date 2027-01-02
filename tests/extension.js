// Types into web pages in a real Chromium with the extension loaded and turned on as a person
// would, and compares the text with the macOS layouts (the sequences of tests/web/mkvectors.py).
//
//   npm install --no-save playwright && npm run test:extension
'use strict';
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const extension = path.join(root, 'build', 'extension');
const vectors = require(path.join(root, 'build', 'web', 'tests.json'));
const COUNT = 250;      // sequences for each layout and kind of box

const PAGE = `<!DOCTYPE html><meta charset="utf-8"><title>Test</title>
<textarea id="textarea"></textarea><input id="input"><div id="rich" contenteditable></div>
<input id="password" type="password"><input id="email" type="email"><input id="locked" readonly value="x">
<input id="short" maxlength="3">
<div id="host"></div><iframe id="framed" srcdoc="<body contenteditable></body>"></iframe>
<a href="/second">Next</a><iframe id="docs"></iframe><output id="canvas"></output>
<script>
// Google Docs in small: a hidden box in an empty frame hears the keys, and the text goes elsewhere.
const box = Object.assign(docs.contentDocument.createElement('div'), { contentEditable: true, textContent: '\u200b\u200b' });
docs.contentDocument.body.append(box);
box.editContext = new docs.contentWindow.EditContext();
box.addEventListener('beforeinput', (e) => { if (e.inputType === 'insertText') { e.preventDefault(); canvas.textContent += e.data; } });
box.addEventListener('keydown', (e) => { if (e.keyCode === 8) { e.preventDefault(); canvas.textContent = [...canvas.textContent].slice(0, -1).join(''); } });
document.getElementById('host').attachShadow({ mode: 'open' }).innerHTML = '<input id="inner">';</script>`;

let failed = 0;
function check(what, got, expected) {
  if (got === expected) { return; }
  if (++failed <= 15) console.log('MISMATCH', what, JSON.stringify({ expected, got }));
}

async function press(page, [, code, shift, , option]) {
  if (option) await page.keyboard.down('AltRight');
  if (shift) await page.keyboard.down('ShiftLeft');
  await page.keyboard.press(code);
  if (shift) await page.keyboard.up('ShiftLeft');
  if (option) await page.keyboard.up('AltRight');
}
const keys = (text) => text.split(' ').map((k) => [0, k.at(-1) === '_' ? 'Space' : 'Key' + k.at(-1).toUpperCase(), k.length > 1, false, false]);
async function type(page, text) { for (const k of keys(text)) await press(page, k); }

(async () => {
  const server = http.createServer((q, r) => { r.setHeader('Content-Type', 'text/html'); r.end(PAGE); });
  await new Promise((r) => server.listen(0, r));
  const { port } = server.address();
  const site = `http://localhost:${port}/`, other = `http://127.0.0.1:${port}/`;
  const context = await chromium.launchPersistentContext('', { channel: 'chromium',
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, '--enable-unsafe-extension-debugging'] });
  const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  const id = worker.url().split('/')[2];
  const cdp = await context.browser().newBrowserCDPSession();

  // Presses the toolbar button, which is what gives the extension access to the tab.
  async function clickButton(url) {
    const { targetInfos } = await cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] });
    await cdp.send('Extensions.triggerAction', { id, targetId: targetInfos.find((t) => t.url === url).targetId });
  }
  const use = (keyboard) => worker.evaluate(async (k) => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return self.use(tab.id, k);
  }, keyboard);
  // Chrome doesn't tell which icon a tab has, so note what the extension sets.
  await worker.evaluate(() => {
    const set = chrome.action.setIcon.bind(chrome.action);
    self.icons = {};
    chrome.action.setIcon = (d) => { self.icons[d.tabId ?? 'all'] = d.path[16].match(/icons\/(.*)-16/)[1]; return set(d); };
  });
  const icon = () => worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return self.icons[tab.id];
  });
  const title = () => worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return chrome.action.getTitle({ tabId: tab.id });
  });
  const value = (page, box) => page.locator(box).evaluate((el) => (el.value ?? el.textContent).replace(/\u00a0/g, ' '));

  const page = await context.newPage();
  await page.goto(site);
  await page.focus('#textarea');
  await type(page, 'k a');
  check('off until turned on', await value(page, '#textarea'), 'ka');
  check('no access before the button is pressed', await use('bharati'), false);
  await clickButton(site);

  for (const layout of ['bharati', 'sharada']) {
    check('turns on', await use(layout), true);
    check('letter on the button', await icon(), layout + '-light');
    // Leave out the numeric keypad, and Caps Lock and the extra key of European keyboards, which
    // an automated browser can't press.
    const tests = vectors[layout].filter((t) => !t.keys.some((k) => k[3] || /^(Numpad|Intl)/.test(k[1]))).slice(0, COUNT);
    for (const box of ['#textarea', '#input', '#rich']) {
      const before = failed;
      for (const t of tests) {
        await page.locator(box).evaluate((el) => { if ('value' in el) el.value = ''; else el.textContent = ''; el.blur(); el.focus(); });
        for (const k of t.keys) await press(page, k);
        check(`${layout} ${box} ${t.keys.map((k) => (k[4] ? 'Option ' : '') + (k[2] ? 'Shift ' : '') + k[1]).join(', ')}`, await value(page, box), t.expect);
      }
      console.log(`${layout} ${box}: ${tests.length} sequences, ${failed - before} mismatches`);
    }
  }

  await use('bharati');
  const typed = async (what, box, text, expected) => {
    await page.focus(box);
    await type(page, text);
    check(what, await value(page, box), expected);
  };
  await typed('password box keeps the ordinary keyboard', '#password', 'k a', 'ka');
  await typed('e-mail box keeps the ordinary keyboard', '#email', 'k a', 'ka');
  await typed('read-only box', '#locked', 'k a', 'x');
  await typed('box with a length limit', '#short', 's f t a k', 'स्त');
  await typed('box in a shadow root', '#inner', 's f t ⇧E', 'स्ते');
  await page.evaluate(() => { document.getElementById('textarea').value = ''; });
  await typed('conjunct and vowel', '#textarea', 's f t e _ k', 'स्ते क');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  await type(page, 'a');
  check('a moved cursor starts afresh', await value(page, '#textarea'), 'स्ते कअ');
  await page.keyboard.press('Control+z');
  check('undo works', (await value(page, '#textarea')).length < 'स्ते कअ'.length, true);
  await page.evaluate(() => { const t = document.getElementById('textarea'); t.value = 'x क y'; t.setSelectionRange(3, 3); });
  await typed('middle of a line', '#textarea', 'g a', 'x कगा y');

  const frame = page.frameLocator('#framed').locator('body');
  await frame.click();
  await type(page, 'k a');
  check('editor in a frame', await frame.textContent(), 'का');
  await page.evaluate(() => { const f = document.createElement('iframe'); f.id = 'late'; f.srcdoc = '<textarea></textarea>'; document.body.append(f); });
  const late = page.frameLocator('#late').locator('textarea');
  await page.focus('#textarea');
  await late.click();
  await page.waitForTimeout(500);
  await type(page, 'k a');
  check('box in a frame added later', await late.inputValue(), 'का');

  await page.evaluate(() => { const s = box.ownerDocument.getSelection(); box.focus(); s.collapse(box.firstChild, 1); });
  await type(page, 's f t e k ⇧R ⇧R ⇧X');
  check('editor like Google Docs', await page.textContent('#canvas'), 'स्तेकृॠ');

  await page.click('a');
  await page.waitForURL(site + 'second');
  await page.waitForTimeout(500);
  await typed('stays on within the site', '#textarea', 'k a', 'का');
  check('letter within the site', await icon(), 'bharati-light');
  await page.goto(other);
  await page.waitForTimeout(500);
  await typed('off on another site', '#textarea', 'k a', 'ka');
  check('lotus on another site', [await icon(), await title()].join(), 'tile,Sarasvati keyboards');
  await page.goBack();
  await page.waitForTimeout(500);
  await page.evaluate(() => { document.getElementById('textarea').value = ''; });
  await typed('Back to the first site agrees with the button', '#textarea', 'k a', / is on$/.test(await title()) ? 'का' : 'ka');
  await clickButton(page.url());
  await use('bharati');
  await use(null);
  await page.evaluate(() => { document.getElementById('textarea').value = ''; });
  await typed('turns off', '#textarea', 'k a', 'ka');

  // The button follows the theme.
  await page.waitForTimeout(500);     // the popup opened above also reports its theme, the real one
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(300);
  check('dark theme', await icon(), 'dark');
  await use('sharada');
  check('letter in the dark theme', await icon(), 'sharada-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForTimeout(300);
  check('letter back in the light theme', await icon(), 'sharada-light');
  await use(null);
  check('light theme', await icon(), 'tile');
  for (const path of ['dark', 'tile', 'bharati-light', 'bharati-dark', 'sharada-light', 'sharada-dark'].flatMap((t) => [16, 32, 48].map((s) => `icons/${t}-${s}.png`))) {
    check(path, await worker.evaluate(async (p) => (await fetch(chrome.runtime.getURL(p)).catch(() => ({}))).ok, path), true);
  }

  const popup = await context.newPage();
  const errors = [];
  popup.on('pageerror', (e) => errors.push(e.message));
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await popup.click('text=Sharada');
  await popup.waitForSelector('#status:not(:empty)');
  check('popup explains a page it may not use', (await popup.textContent('#status')).startsWith("Extensions can't type"), true);
  check('popup errors', errors.join(), '');

  console.log(failed ? `${failed} mismatches` : 'All extension checks passed');
  await context.close();
  server.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
