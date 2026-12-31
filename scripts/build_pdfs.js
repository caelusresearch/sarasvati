// Makes the PDFs that the online page offers: a sheet for each layout, and the sample words.
// They are tracked in online/, so run this after changing a layout or scripts/sample-words.json:
//
//   npm run build:online && npm install --no-save playwright && node scripts/build_pdfs.js
//
// Everything on the layout sheets is computed from the layouts by online/engine.js.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
for (const f of ['layouts.js', 'words.js', 'engine.js']) require(path.join(root, 'build', 'online', f));
const { SHIFT, OPTION, press, type } = globalThis.SarasvatiEngine;
const SITE = 'https://caelusresearch.io/research/open-source/sarasvati/';
const AUTHOR = 'Vivekanand Pujar, Caelus Research';
const symbol = fs.readFileSync(path.join(root, 'online', 'favicon.svg'), 'utf8').replace(/<style>.*?<\/style>/s, '');
const samples = JSON.parse(fs.readFileSync(path.join(__dirname, 'sample-words.json'), 'utf8'));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
// Libertinus Keyboard draws each letter as a key, and the word Shift as one wide key.
const caps = (keys) => `<span class="keys">${esc(keys.replaceAll('⇧', 'Shift'))}</span>`;
const code = (k) => (k === '`' ? 'Backquote' : 'Key' + k);
const strokes = (keys) => keys.split(' ').map((k) => [code(k.at(-1)), k.length > 1 ? SHIFT : 0]);

const page = (title, note, css, body) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Libertinus+Keyboard&family=Noto+Serif+Kannada&family=Tiro+Devanagari+Sanskrit"><style>
*{box-sizing:border-box}body{margin:0;font:10pt Inter;color:#141414;-webkit-print-color-adjust:exact}
header{display:grid;grid-template-columns:20mm 1fr;gap:0 5mm;align-items:center;margin-bottom:5mm;color:#070d59}
header svg{width:20mm;height:20mm;display:block;fill:#070d59}header div{line-height:1.3}
.co{font-size:11pt;letter-spacing:.03em}h1{font-size:19pt;margin:0;font-weight:600;line-height:1.25}.n{font-size:9pt;color:#5c5c66}
footer{display:flex;justify-content:space-between;margin-top:4mm;font-size:8.5pt;color:#5c5c66}a{color:inherit;text-decoration:none}
.keys{font:12pt "Libertinus Keyboard";white-space:nowrap}
[lang=kn]{font-family:"Noto Serif Kannada"}[lang=sa]{font-family:"Tiro Devanagari Sanskrit"}
${css}</style></head><body>
<header>${symbol}<div><div class="co">Caelus Research</div><h1>${title}</h1><div class="n">${note}</div></div></header>
${body}
<footer><a href="https://caelusresearch.io/">caelusresearch.io</a><a href="${SITE}">${SITE.slice(8, -1)}</a></footer></body></html>`;

// ---- the sample words ----
const sampleWords = page('Sample Words for Sarasvati',
  'The same keys type both words: Kannada in Sharada, Devanagari in Bharati. ⇧ is Shift.',
  `@page{size:A4;margin:11mm 15mm 9mm}
table{border-collapse:collapse;width:100%}th{background:#070d59;color:#fff;text-align:left;font-weight:600;font-size:9pt;white-space:nowrap;padding:1.8mm 2.5mm}
td{white-space:nowrap;overflow:hidden;height:7.4mm;padding:0 2.5mm;border-bottom:.2mm solid #d5d5da;vertical-align:middle;line-height:1}
tr{break-inside:avoid}td[lang]{font-size:13pt;width:43mm}td .keys{line-height:1}td[lang=kn] span{position:relative;top:.75mm}`,
  `<table><thead><tr><th>Kannada Sample Word</th><th>Sanskrit Sample Word</th><th>Key Sequence</th></tr></thead><tbody>${samples.map((w) =>
    `<tr><td lang="kn"><span>${w.kn}</span></td><td lang="sa">${w.sa}</td><td>${caps(w.keys)}</td></tr>`).join('')}</tbody></table>`);

// ---- a layout ----
const keyRow = (s) => [...s].map((c) => ['Key' + c, c]);
const ROWS = [
  [['Backquote', '`'], ...[...'1234567890'].map((d) => ['Digit' + d, d]), ['Minus', '-'], ['Equal', '='], [null, 'Delete', 1.6]],
  [[null, 'Tab', 1.6], ...keyRow('QWERTYUIOP'), ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\']],
  [[null, 'Caps Lock', 1.9], ...keyRow('ASDFGHJKL'), ['Semicolon', ';'], ['Quote', "'"], [null, 'Enter', 1.9]],
  [[null, 'Shift', 2.5], ...keyRow('ZXCVBNM'), ['Comma', ','], ['Period', '.'], ['Slash', '/'], [null, 'Shift', 2.5]],
];
const face = (t) => (t === '\u200c' ? 'ZWNJ' : t === '\u200d' ? 'ZWJ' : /^\p{M}/u.test(t) ? '◌' + t : t);

function layoutSheet({ id, name, lang, script, partner, consonants }) {
  const layout = globalThis.SARASVATI_LAYOUTS[id];
  const at = (c, layer) => press(layout, -1, c, layer)?.text || '';
  const span = (t) => `<span lang="${lang}">${esc(t)}</span>`;
  const key = ([c, label, width]) => {
    if (!c) return `<div class="key side" style="flex-grow:${width}">${label}</div>`;
    const plain = at(c, 0), shifted = at(c, SHIFT), option = at(c, OPTION) || at(c, SHIFT | OPTION);
    const small = (t) => (t.startsWith('ZW') ? ' class="zw"' : '');
    return `<div class="key"><small>${esc(label)}</small><b lang="${lang}">${esc(face(plain))}</b>`
      + `<i lang="${lang}">${shifted === plain ? '' : esc(face(shifted))}</i><u lang="${lang}"${small(face(option))}>${esc(face(option))}</u></div>`;
  };
  const ka = at('KeyK', 0);
  const joins = ['A', 'I', '⇧I', 'U', '⇧U', '⇧R', '⇧R ⇧X', 'E', '⇧E', '⇧Y', 'O', '⇧O', '⇧V', '⇧M', '⇧H', '`'];
  const signs = joins.map((k) => [k, type(layout, strokes('K ' + k))])
    .filter(([, t], i, all) => all.findIndex(([, u]) => u === t) === i);
  const extras = ROWS.flat().filter(([c]) => c && at(c, SHIFT | OPTION)).map(([c, label]) => [label, at(c, SHIFT | OPTION)]);
  const names = { '\u200c': 'ZWNJ, stops a conjunct', '\u200d': 'ZWJ, asks for a joined form', '\u0cbc': 'nukta, after a consonant', '₹': '₹, the rupee sign' };
  return page(`${name} Keyboard Layout`, `${script} on macOS and Windows. ${partner}`,
    `@page{size:A4 landscape;margin:10mm 13mm 8mm}header{margin-bottom:4mm}footer{margin-top:4mm}
.board{background:#070d59;border-radius:3mm;padding:3mm;display:grid;gap:1.4mm}.row{display:flex;gap:1.4mm}
.key{position:relative;flex:1 1 0;min-width:0;height:20mm;background:#fff;border-radius:1.4mm;color:#070d59}
.side{background:#c9cef0;font-size:8pt;display:grid;place-items:center}
.key small{position:absolute;left:1.4mm;top:1mm;font-size:7.5pt;color:#5b608f}
.key b{position:absolute;left:1.6mm;bottom:1.6mm;font-weight:400;font-size:19pt;line-height:1.15}
.key i{position:absolute;right:1.4mm;top:.7mm;font-style:normal;font-size:13pt;line-height:1.3}
.key u{position:absolute;right:1.4mm;bottom:1.4mm;text-decoration:none;font-size:10pt;line-height:1.2;color:#b3261e}.key u.zw{font:6pt Inter;bottom:2mm}
.legend{display:flex;gap:7mm;font-size:8.5pt;color:#3c3c46;margin:2.6mm 0 3.4mm}.legend b{font-weight:600;color:#070d59}.legend .o{color:#b3261e}
.info{display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:0 9mm}h2{font-size:10pt;font-weight:600;color:#070d59;margin:0 0 1.5mm}
.info p{font-size:8.5pt;line-height:1.45;margin:0 0 1.5mm;color:#3c3c46}.info p [lang]{font-size:10pt;display:inline-block}
.signs{display:grid;grid-template-columns:repeat(4,1fr);gap:.8mm 3mm}.signs div,.pair{display:flex;align-items:center;gap:2mm;white-space:nowrap;height:6.2mm}
.info .keys{font-size:10.5pt;line-height:1}.signs [lang],.pair [lang]{font-size:13pt;line-height:1}.pair [lang]{min-width:19mm}.signs [lang=kn],.pair [lang=kn]{position:relative;top:.7mm}.pair em{font-style:normal;font-size:8.5pt;color:#3c3c46}`,
    `<div class="board">${ROWS.map((r) => `<div class="row">${r.map(key).join('')}</div>`).join('')}</div>
<div class="legend"><span><b>Large letter:</b> the key alone</span><span><b>Top right:</b> with Shift</span><span class="o"><b class="o">Red digits:</b> with Option</span><span class="o"><b class="o">Other red signs:</b> with Shift+Option</span><span>On Windows, Option is AltGr (the right Alt key).</span></div>
<div class="info"><section><h2>A vowel joins the consonant before it</h2><p>Type ${caps('K')} for ${span(ka)}, then:</p><div class="signs">${signs.map(([k, t]) => `<div>${span(t)}${caps(k)}</div>`).join('')}</div></section>
<section><h2>Joining consonants</h2><p>${caps('F')} types the halant (${span(face(at('KeyF', 0)))}), which joins two consonants.</p>${consonants.map((k) => `<div class="pair">${span(type(layout, strokes(k)))}${caps(k)}</div>`).join('')}</section>
<section><h2>With Shift+Option</h2>${extras.map(([k, t]) => `<div class="pair">${caps(k)}<em>${names[t] || span(t)}</em></div>`).join('')}</section></div>`);
}

// Chromium fills in only the title, so add the other details as an incremental update of the file.
function describe(file, details) {
  const pdf = fs.readFileSync(file), text = pdf.toString('latin1');
  const last = (re) => [...text.matchAll(re)].at(-1);
  const info = last(/\/Info (\d+) 0 R/g)[1], size = last(/\/Size (\d+)/g)[1], catalog = last(/\/Root (\d+ 0 R)/g)[1], prev = last(/startxref\s+(\d+)/g)[1];
  const old = text.match(new RegExp(`(?:^|\\n)${info} 0 obj\\s*<<([\\s\\S]*?)>>\\s*endobj`))[1];
  const kept = [...old.matchAll(/\/(?:Producer|CreationDate|ModDate) \([^)]*\)/g)].map((m) => m[0]);
  const hex = (s) => '<FEFF' + [...Array(s.length).keys()].map((i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('').toUpperCase() + '>';
  const start = pdf.length + 1;
  const object = `${info} 0 obj\n<<${[...Object.entries(details).map(([k, v]) => `/${k} ${hex(v)}`), ...kept].join('\n')}>>\nendobj\n`;
  fs.appendFileSync(file, `\n${object}xref\n${info} 1\n${String(start).padStart(10, '0')} 00000 n \ntrailer\n<</Size ${size}\n/Root ${catalog}\n/Info ${info} 0 R\n/Prev ${prev}>>\nstartxref\n${start + object.length}\n%%EOF\n`, 'latin1');
}

const FILES = [
  ['sarasvati-sample-words.pdf', sampleWords, 'Sample Words for Sarasvati',
    '30 words in Kannada and Sanskrit, with the keys that type them in the Sharada and Bharati keyboard layouts',
    'Sarasvati, Bharati, Sharada, keyboard layout, Kannada, Devanagari, Sanskrit, sample words, key sequences, ಕನ್ನಡ, संस्कृतम्'],
  ['bharati-keyboard-layout.pdf', layoutSheet({ id: 'bharati', name: 'Bharati', lang: 'sa', script: 'Devanagari', partner: 'Sharada types the Kannada partner of each letter with the same keys.', consonants: ['K F T', 'T F R', 'S F T F R', 'J F Z'] }),
    'Bharati Keyboard Layout', 'The Bharati keyboard layout for typing Devanagari on macOS and Windows',
    'Bharati, Sarasvati, keyboard layout, Devanagari, Sanskrit, Hindi, Marathi, macOS, Windows, देवनागरी, संस्कृतम्'],
  ['sharada-keyboard-layout.pdf', layoutSheet({ id: 'sharada', name: 'Sharada', lang: 'kn', script: 'Kannada', partner: 'Bharati types the Devanagari partner of each letter with the same keys.', consonants: ['K F T', 'T F R', 'S F T F R', 'J F Z'] }),
    'Sharada Keyboard Layout', 'The Sharada keyboard layout for typing Kannada on macOS and Windows',
    'Sharada, Sarasvati, keyboard layout, Kannada, macOS, Windows, ಕನ್ನಡ'],
];
(async () => {
  const browser = await chromium.launch();
  for (const [file, html, Title, Subject, Keywords] of FILES) {
    const p = await browser.newPage();
    await p.setContent(html, { waitUntil: 'networkidle' });
    for (const f of ['Inter', 'Libertinus Keyboard', 'Noto Serif Kannada', 'Tiro Devanagari Sanskrit']) {
      if (!(await p.evaluate(async (n) => (await document.fonts.load(`12pt "${n}"`, 'Aकಕ')).length, f))) throw new Error(`${f} did not load`);
    }
    await p.evaluate(() => document.fonts.ready);
    const out = path.join(root, 'online', file);
    await p.pdf({ path: out, preferCSSPageSize: true, printBackground: true, tagged: true });
    describe(out, { Title, Author: AUTHOR, Subject, Keywords, Creator: 'Caelus Research' });
    await p.close();
    console.log(`online/${file}: ${Math.round(fs.statSync(out).size / 1024)} KB`);
  }
  await browser.close();
})();
