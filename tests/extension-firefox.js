// Types into web pages in a real Firefox with the extension loaded and turned on from its button,
// and compares the text with the macOS layouts (the sequences of tests/web/mkvectors.py).
// It drives Firefox through geckodriver alone. Both must be installed:
//
//   npm run test:extension:firefox        (GECKODRIVER and FIREFOX can name the programs)
'use strict';
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');
const root = path.join(__dirname, '..');
const extension = path.join(root, 'build', 'extension-firefox');
const vectors = require(path.join(root, 'build', 'web', 'tests.json'));
const ID = require(path.join(extension, 'manifest.json')).browser_specific_settings.gecko.id;
const COUNT = 250;      // sequences for each layout and kind of box

const PAGE = `<!DOCTYPE html><meta charset="utf-8"><title>Test</title>
<textarea id="textarea"></textarea><input id="input"><div id="rich" contenteditable></div>
<input id="password" type="password"><input id="email" type="email"><input id="locked" readonly value="x">
<input id="short" maxlength="3"><div id="own" contenteditable></div>
<div id="host"></div><iframe id="framed" srcdoc="<body contenteditable></body>"></iframe>
<iframe id="docs" class="docs-texteventtarget-iframe"></iframe><output id="canvas"></output>
<a href="/second">Next</a>
<script>
window.heard = [];
for (const type of ['beforeinput', 'textInput', 'input']) rich.addEventListener(type, (e) => heard.push(type + ':' + (e.inputType || '') + ':' + e.data));
// Slate in small: it makes every change itself.
own.addEventListener('beforeinput', (e) => { e.preventDefault(); if (e.inputType === 'insertText') { own.textContent += e.data; getSelection().collapse(own, own.childNodes.length); } });
// Google Docs in small: a hidden box in an empty frame hears the keys, and the text goes elsewhere.
addEventListener('load', () => {
  const d = docs.contentDocument, box = d.body;
  box.contentEditable = true;
  box.addEventListener('beforeinput', (e) => { if (e.inputType === 'insertText') { e.preventDefault(); canvas.textContent += e.data; } });
  box.addEventListener('keydown', (e) => { if (e.keyCode === 8) { e.preventDefault(); canvas.textContent = [...canvas.textContent].slice(0, -1).join(''); } });
});
host.attachShadow({ mode: 'open' }).innerHTML = '<input id="inner">';</script>`;

let failed = 0;
function check(what, got, expected) {
  if (got === expected) return;
  if (++failed <= 25) console.log('MISMATCH', what, JSON.stringify({ expected, got }));
}

// --- WebDriver ---
const PORT = 4455;
let session = '';
async function call(method, command, body) {
  const r = await fetch(`http://127.0.0.1:${PORT}${session}${command}`, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const { value } = await r.json();
  if (!r.ok) throw new Error(`${command}: ${value.error}: ${value.message}`);
  return value;
}
const run = (script, ...args) => call('POST', '/execute/sync', { script, args });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function inBrowser(script, ...args) {
  await call('POST', '/moz/context', { context: 'chrome' });
  try { return await run(script, ...args); } finally { await call('POST', '/moz/context', { context: 'content' }); }
}

// --- Keys, as on a US keyboard ---
const SHIFT = '\uE008', OPTION = '\uE052';
const PAIRS = { Minus: '-_', Equal: '=+', Quote: '\'"', Semicolon: ';:', Backquote: '`~', BracketLeft: '[{', BracketRight: ']}',
  Backslash: '\\|', Slash: '/?', Period: '.>', Comma: ',<', Space: '  ' };
function character(code, shift) {
  if (code.startsWith('Key')) return shift ? code[3] : code[3].toLowerCase();
  if (code.startsWith('Digit')) return shift ? ')!@#$%^&*('[code[5]] : code[5];
  return PAIRS[code][shift ? 1 : 0];
}
const down = (value) => ({ type: 'keyDown', value }), up = (value) => ({ type: 'keyUp', value });
async function press(keys) {
  const actions = keys.flatMap(([, code, shift, , option]) => {
    const c = character(code, shift);
    return [...(option ? [down(OPTION)] : []), ...(shift ? [down(SHIFT)] : []), down(c), up(c),
      ...(shift ? [up(SHIFT)] : []), ...(option ? [up(OPTION)] : [])];
  });
  await call('POST', '/actions', { actions: [{ type: 'key', id: 'keys', actions }] });
}
const chord = (...keys) => call('POST', '/actions', { actions: [{ type: 'key', id: 'keys', actions: [...keys.map(down), ...keys.toReversed().map(up)] }] });
const type = (text) => press(text.split(' ').map((k) => [0, k.at(-1) === '_' ? 'Space' : 'Key' + k.at(-1).toUpperCase(), k.length > 1, false, false]));

async function main() {
  const server = http.createServer((q, r) => { r.setHeader('Content-Type', 'text/html'); r.end(PAGE); });
  await new Promise((r) => server.listen(0, r));
  const { port } = server.address();
  const site = `http://localhost:${port}/`, other = `http://127.0.0.1:${port}/`;

  const options = { args: ['-headless'], ...(process.env.FIREFOX && { binary: process.env.FIREFOX }) };
  for (let i = 0; ; i++) {      // geckodriver needs a moment to start
    try { const s = await call('POST', '/session', { capabilities: { alwaysMatch: { 'moz:firefoxOptions': options } } });
      session = '/session/' + s.sessionId; console.log('Firefox', s.capabilities.browserVersion); break; }
    catch (e) { if (i > 20 || e.cause?.code !== 'ECONNREFUSED') throw e; await wait(250); }
  }
  check('add-on ID', await call('POST', '/moz/addon/install', { path: extension, temporary: true }), ID);

  // The page is the first tab; the popup, opened as a page in a second one, talks to background.js.
  const pageTab = await call('GET', '/window');
  const popupTab = (await call('POST', '/window/new', { type: 'tab' })).handle;
  const popupUrl = await inBrowser('return WebExtensionPolicy.getByID(arguments[0]).getURL("popup.html")', ID);
  await call('POST', '/window', { handle: popupTab });
  await call('POST', '/url', { url: popupUrl });
  const inPopup = async (body, ...args) => {
    await call('POST', '/window', { handle: popupTab });
    try {
      const r = await call('POST', '/execute/async', { script: `const done = arguments[arguments.length - 1], args = [...arguments].slice(0, -1);
        (async () => { const [tab] = (await browser.tabs.query({})).sort((a, b) => a.index - b.index); ${body} })().then((r) => done({ r }), (e) => done({ error: String(e) }));`, args });
      if (r.error) throw new Error(r.error);
      return r.r;
    } finally { await call('POST', '/window', { handle: pageTab }); }
  };
  const use = (id) => inPopup('return browser.runtime.sendMessage({ ask: "use", tabId: tab.id, id: args[0] })', id);
  const title = () => inPopup('return browser.action.getTitle({ tabId: tab.id })');
  // Clicks the real toolbar button, which is what gives the extension access to the page.
  async function clickButton() {
    await inBrowser(`const id = arguments[0].toLowerCase().replace(/[^a-z0-9_-]/g, '_') + '-BAP';
      const node = document.getElementById(id);
      if (!node) throw new Error('no button ' + id);
      if (!node.closest('#nav-bar')) throw new Error('the button is not on the toolbar');
      node.click();`, ID);
    await wait(700);
    const open = await inBrowser(`const p = [...document.querySelectorAll('panel')].find((p) => p.state === 'open' && p.querySelector('.webextension-popup-browser'));
      const b = p?.querySelector('.webextension-popup-browser'); const size = b && [b.clientWidth, b.clientHeight].join('x'); p?.hidePopup(); return size;`);
    check('the button opens the popup', /^3\d\dx\d{3}$/.test(open), true);
    await wait(200);
    return open;
  }
  const value = (box) => run(`const el = document.getElementById(arguments[0]) || document.getElementById('host').shadowRoot.getElementById(arguments[0]);
    return (el.value ?? el.textContent).replace(/\\u00a0/g, ' ');`, box);
  const focus = (box, clear) => run(`const el = document.getElementById(arguments[0]) || document.getElementById('host').shadowRoot.getElementById(arguments[0]);
    if (arguments[1]) { if ('value' in el) el.value = ''; else el.textContent = ''; } el.blur(); el.focus();`, box, !!clear);
  const typed = async (what, box, text, expected, clear) => {
    await focus(box, clear);
    await type(text);
    check(what, await value(box), expected);
  };

  await call('POST', '/window', { handle: pageTab });
  await call('POST', '/url', { url: site });
  await typed('off until turned on', 'textarea', 'k a', 'ka');
  check('no access before the button is pressed', await use('bharati'), false);
  console.log('popup size', await clickButton());

  for (const layout of ['bharati', 'sharada']) {
    check('turns on', await use(layout), true);
    check('title of the button', /: (Bharati|Sharada) is on$/.test(await title()), true);
    const tests = vectors[layout].filter((t) => !t.keys.some((k) => k[3] || /^(Numpad|Intl)/.test(k[1]))).slice(0, COUNT);
    for (const box of ['textarea', 'input', 'rich']) {
      const before = failed;
      for (const t of tests) {
        await focus(box, true);
        await press(t.keys);
        check(`${layout} ${box} ${t.keys.map((k) => (k[4] ? 'Option ' : '') + (k[2] ? 'Shift ' : '') + k[1]).join(', ')}`, await value(box), t.expect);
      }
      console.log(`${layout} ${box}: ${tests.length} sequences, ${failed - before} mismatches`);
    }
  }

  await use('bharati');
  await focus('rich', true);
  await run('heard.length = 0');
  await type('k a');
  check('each change is announced once', await run('return heard.join(" ")'),
    ['क', 'ा'].map((c) => `beforeinput:insertText:${c} textInput::${c} input:insertText:${c}`).join(' '));
  await typed('password box keeps the ordinary keyboard', 'password', 'k a', 'ka');
  await typed('e-mail box keeps the ordinary keyboard', 'email', 'k a', 'ka');
  await typed('read-only box', 'locked', 'k a', 'x');
  await typed('box with a length limit', 'short', 's f t a k', 'स्त');
  await typed('box in a shadow root', 'inner', 's f t ⇧E', 'स्ते');
  await typed('editor that makes its own changes', 'own', 's f t e', 'स्ते');
  await typed('conjunct and vowel', 'textarea', 's f t e _ k', 'स्ते क', true);
  await chord('\uE012');
  await chord('\uE014');
  await type('a');
  check('a moved cursor starts afresh', await value('textarea'), 'स्ते कअ');
  await chord('\uE009', 'z');
  check('undo works', (await value('textarea')).length < 'स्ते कअ'.length, true);
  await run(`const t = document.getElementById('textarea'); t.value = 'x क y'; t.focus(); t.setSelectionRange(3, 3);`);
  await type('g a');
  check('middle of a line', await value('textarea'), 'x कगा y');

  const inFrame = async (id, text) => {
    await run(`const f = document.getElementById(arguments[0]); f.focus(); (f.contentDocument.querySelector('textarea') || f.contentDocument.body).focus();`, id);
    await wait(500);
    await type(text);
  };
  await inFrame('framed', 'k a');
  check('editor in a frame', await run('return framed.contentDocument.body.textContent'), 'का');
  await run(`const f = document.createElement('iframe'); f.id = 'late'; f.srcdoc = '<textarea></textarea>'; document.body.append(f); document.getElementById('textarea').focus();`);
  await wait(500);
  await inFrame('late', 'k a');
  check('box in a frame added later', await run('return late.contentDocument.querySelector("textarea").value'), 'का');
  await inFrame('docs', 's f t e k ⇧R ⇧R ⇧X');
  check('editor like Google Docs', await run('return canvas.textContent'), 'स्तेकृॠ');

  // Firefox gives access to one page, not to the site, so a new page needs the button again.
  await run('history.pushState({}, "", "/same-page")');
  await typed('stays on when the address changes within a page', 'textarea', 'k a', 'का', true);
  await run('document.querySelector("a").click()');
  await wait(1000);
  await typed('off on the next page', 'textarea', 'k a', 'ka', true);
  check('button on the next page', await title(), 'Sarasvati keyboards');
  await call('POST', '/back', {});
  await wait(500);
  await typed('Back agrees with the button', 'textarea', 'k a', / is on$/.test(await title()) ? 'का' : 'ka', true);
  await call('POST', '/url', { url: other });
  await typed('off on another site', 'textarea', 'k a', 'ka', true);
  await clickButton();
  check('turns on again', await use('bharati'), true);
  await typed('types again', 'textarea', 'k a', 'का', true);
  await use(null);
  await typed('turns off', 'textarea', 'k a', 'ka', true);

  // The popup, opened as a page: it explains a page it may not use.
  await call('POST', '/window', { handle: popupTab });
  await run('document.querySelector("input[value=sharada]").click()');
  await wait(500);
  check('popup explains a page it may not use', (await run('return document.getElementById("status").textContent')).startsWith("Extensions can't type"), true);
  console.log('shortcut:', await run('return document.getElementById("shortcut").textContent'));
  check('shortcut shown', await run('return document.getElementById("shortcut").hidden'), false);
  server.close();
}

const driver = spawn(process.env.GECKODRIVER || 'geckodriver', ['--port', String(PORT), '--allow-system-access'], { stdio: ['ignore', 'ignore', 'inherit'] });
driver.on('error', (e) => { console.error(`geckodriver: ${e.message}`); process.exit(1); });
main().catch((e) => { failed++; console.error(e); }).finally(async () => {
  if (session) await call('DELETE', '').catch(() => {});
  driver.kill();
  console.log(failed ? `${failed} mismatches` : 'All Firefox extension checks passed');
  process.exit(failed ? 1 : 0);
});
