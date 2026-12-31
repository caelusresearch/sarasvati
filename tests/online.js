// Checks the online page's typing engine against the macOS layouts, with the random key
// sequences of tests/web/mkvectors.py, and that the keys of the practice words and
// of the sample words sheet type those words.
// Run by `npm run test:online`, which builds the page and the sequences first.
'use strict';
const path = require('node:path');
const dir = path.join(__dirname, '..', 'build', 'online');
for (const f of ['layouts.js', 'words.js', 'engine.js']) require(path.join(dir, f));
const { SHIFT, OPTION, CAPS, type } = globalThis.SarasvatiEngine;
const vectors = require(path.join(__dirname, '..', 'build', 'web', 'tests.json'));

let failed = 0;
function check(what, got, expected) {
  if (got === expected) return;
  if (++failed <= 10) console.log('MISMATCH', what, JSON.stringify({ expected, got }));
}
for (const [id, tests] of Object.entries(vectors)) {
  const layout = globalThis.SARASVATI_LAYOUTS[id];
  const before = failed;
  for (const t of tests) {
    const keys = t.keys.map(([, code, shift, caps, option]) => [code, shift * SHIFT + option * OPTION + caps * CAPS]);
    check(`${id} ${JSON.stringify(keys)}`, type(layout, keys), t.expect);
  }
  const words = globalThis.SARASVATI_WORDS[id];
  for (const w of words) {
    const keys = w.keys.split(' ').map((k) => ['Key' + k.at(-1), k.length > 1 ? SHIFT : 0]);
    check(`${id} ${w.keys}`, type(layout, keys), w.word);
  }
  console.log(`${id} online: ${tests.length} sequences, ${words.length} words, ${failed - before} mismatches`);
}
const samples = require(path.join(__dirname, '..', 'scripts', 'sample-words.json'));
const before = failed;
for (const w of samples) {
  // Each key is one letter, with ⇧ before it when Shift is held.
  const keys = w.keys.split(' ').map((k) => [k.at(-1) === '`' ? 'Backquote' : 'Key' + k.at(-1), k.length > 1 ? SHIFT : 0]);
  check(`sample ${w.keys}`, type(globalThis.SARASVATI_LAYOUTS.bharati, keys), w.sa);
  check(`sample ${w.keys}`, type(globalThis.SARASVATI_LAYOUTS.sharada, keys), w.kn);
}
console.log(`sample words sheet: ${samples.length} words, ${failed - before} mismatches`);
process.exit(failed ? 1 : 0);
