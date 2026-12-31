// The page around the engine: key events, the on-screen keyboard and the practice words.
{
  const { SHIFT, OPTION, CAPS, press } = globalThis.SarasvatiEngine;
  const LAYOUTS = globalThis.SARASVATI_LAYOUTS;
  const WORDS = globalThis.SARASVATI_WORDS;
  const MAC = /Mac|iPhone|iPad/.test(navigator.platform);
  const OPTION_NAME = MAC ? 'Option' : 'AltGr';
  const $ = (id) => document.getElementById(id);
  const box = $('text');
  const LANG = { bharati: 'sa', sharada: 'kn', english: 'en' };

  // [KeyboardEvent.code, US character, US character with Shift]
  const ROWS = [
    [['Backquote', '`', '~'], ...[...'1234567890'].map((d, i) => ['Digit' + d, d, '!@#$%^&*()'[i]]), ['Minus', '-', '_'], ['Equal', '=', '+']],
    [...letters('QWERTYUIOP'), ['BracketLeft', '[', '{'], ['BracketRight', ']', '}'], ['Backslash', '\\', '|']],
    [...letters('ASDFGHJKL'), ['Semicolon', ';', ':'], ['Quote', "'", '"']],
    [...letters('ZXCVBNM'), ['Comma', ',', '<'], ['Period', '.', '>'], ['Slash', '/', '?']],
  ];
  function letters(s) { return [...s].map((c) => ['Key' + c, c.toLowerCase(), c]); }

  // English on the on-screen keyboard uses a table of the same shape as the other two.
  LAYOUTS.english = { terminators: [], states: [], keys: { Space: every(' ', ' ') } };
  for (const [code, plain, shifted] of ROWS.flat()) LAYOUTS.english.keys[code] = every(plain, shifted, /^Key/.test(code));
  function every(plain, shifted, isLetter) {
    const on = isLetter ? [shifted, plain] : [plain, shifted];
    return { 0: [plain, -1], 1: [shifted, -1], 4: [on[0], -1], 5: [on[1], -1] };
  }

  let current = 'bharati';
  let pending = { state: -1, at: -1, value: '' };   // state left by the last key, and where
  let held = 0;       // Shift, Option and Caps Lock on the real keyboard
  let latched = 0;    // Shift and Option tapped on the screen, for one key
  let rightAlt = false;
  let playing = 0;
  let mode = 'try';
  let peeking = false;   // Ctrl+Option+Shift is held

  // ---- typing ----
  function state() {
    const here = box.selectionStart === box.selectionEnd && box.selectionStart === pending.at && box.value === pending.value;
    return here ? pending.state : -1;
  }
  function forget() { pending = { state: -1, at: -1, value: '' }; }

  // execCommand keeps the browser's own undo working, which setRangeText doesn't.
  function replace(start, end, text) {
    if (start === end && !text) return;
    // Browsers won't start a selection inside a cluster such as स्त, so replace the whole word.
    if (start < end) {
      const before = box.value.slice(0, start);
      let wordStart = start;
      while (wordStart && !/\s/.test(before[wordStart - 1])) wordStart--;
      text = before.slice(wordStart) + text;
      start = wordStart;
    }
    box.focus({ preventScroll: true });
    box.setSelectionRange(start, end);
    const done = text ? document.execCommand('insertText', false, text) : document.execCommand('delete');
    if (!done) { box.setRangeText(text, start, end, 'end'); save(); }
  }

  function strike(code, layer) {
    const r = press(LAYOUTS[current], state(), code, layer);
    if (!r) return false;
    replace(box.selectionStart - r.remove, box.selectionEnd, r.text);
    pending = { state: r.state, at: box.selectionStart, value: box.value };
    return true;
  }

  // Deletes one character, as Backspace does with the installed keyboards.
  function backspace() {
    const { selectionStart: a, selectionEnd: b } = box;
    const last = [...box.value.slice(0, a)].pop() || '';
    replace(a === b ? a - last.length : a, b, '');
    forget();
  }

  // ---- the real keyboard ----
  function optionDown(e) {
    if (MAC) return e.altKey && !e.ctrlKey;
    return e.getModifierState('AltGraph') || (rightAlt && e.altKey) || (e.ctrlKey && e.altKey);
  }
  function readModifiers(e) {
    held = (e.shiftKey ? SHIFT : 0) | (optionDown(e) ? OPTION : 0) | (e.getModifierState('CapsLock') ? CAPS : 0);
    // AltGr can arrive as Ctrl+Alt on Windows, and Shift+AltGr types characters.
    peeking = e.ctrlKey && e.altKey && e.shiftKey && !e.getModifierState('AltGraph');
    showDesk();
  }
  addEventListener('keydown', (e) => {
    if (e.code === 'AltRight') rightAlt = true;
    readModifiers(e);
    if (e.target === box) onKey(e);
    draw();
  });
  addEventListener('keyup', (e) => {
    if (e.code === 'AltRight') rightAlt = false;
    readModifiers(e);
    keyEl(e.code)?.classList.remove('down');
    draw();
  });
  addEventListener('blur', () => { held = 0; rightAlt = peeking = false; showDesk(); for (const k of document.querySelectorAll('.down')) k.classList.remove('down'); draw(); });

  function onKey(e) {
    if (/^(Shift|Alt|Control|Meta|CapsLock)/.test(e.code)) {
      // Windows would otherwise move to the browser's menu when right Alt is released.
      if (e.code === 'AltRight' && !MAC) e.preventDefault();
      return;
    }
    playing = 0;
    const shortcut = e.metaKey || ((e.ctrlKey || e.altKey) && !(held & OPTION));
    // The numeric keypad stays with the browser, because it is arrow keys when Num Lock is off.
    if (e.isComposing || shortcut || /^Numpad/.test(e.code) || current === 'english' || !LAYOUTS[current].keys[e.code]) {
      forget();
      if (!shortcut) keyEl(e.code)?.classList.add('down');
      return;
    }
    if (strike(e.code, held | latched)) {
      e.preventDefault();
      latched = 0;
      keyEl(e.code)?.classList.add('down');
    }
  }

  // ---- the on-screen keyboard ----
  function keyEl(code) { return document.querySelector(`[data-code="${code}"]`); }
  function make(code, cls, label) {
    const k = document.createElement('button');
    k.type = 'button'; k.tabIndex = -1; k.className = 'key ' + cls; k.dataset.code = code;
    const b = document.createElement('b');
    b.textContent = label || '';
    if (!label) k.append(document.createElement('small'), document.createElement('i'));
    k.append(b);
    return k;
  }
  const extras = [
    [null, make('Backspace', 'side word w15', '⌫')],
    [null, null],
    [null, make('Enter', 'side word w15', 'Enter')],
    [make('ShiftLeft', 'side word w15', 'Shift'), make('ShiftRight', 'side word w15', 'Shift')],
  ];
  ROWS.forEach((row, n) => {
    const el = document.createElement('div');
    el.className = 'row';
    const [before, after] = extras[n];
    el.append(...[before, ...row.map(([code]) => make(code, '')), after].filter(Boolean));
    $('board').append(el);
  });
  keyEl('Backspace').setAttribute('aria-label', 'Delete');
  const lastRow = document.createElement('div');
  lastRow.className = 'row';
  lastRow.append(make('AltLeft', 'side word w2', OPTION_NAME), make('Space', 'word w7', 'Space'), make('AltRight', 'side word w2', OPTION_NAME));
  $('board').append(lastRow);

  // A sign on its own gets a dotted circle to sit on; invisible characters get their name.
  function face(text) {
    if (text === '\u200c') return 'ZWNJ';
    if (text === '\u200d') return 'ZWJ';
    return /^\p{M}/u.test(text) ? '◌' + text : text;
  }

  // Each key shows what it would type now, so after a consonant the vowels show joined to it.
  function draw() {
    const layout = LAYOUTS[current], now = state();
    // The popover shows the plain keys, not the layer of the keys that hold it open.
    const layer = $('desk').classList.contains('peek') ? held & CAPS : held | latched;
    for (const [code, plain] of ROWS.flat()) {
      const k = keyEl(code), r = press(layout, now, code, layer);
      const shifted = layer & SHIFT ? null : press(layout, -1, code, layer | SHIFT);
      const [small, corner, main] = k.children;
      const showCorner = shifted && shifted.text !== r?.text && !(current === 'english' && /^Key/.test(code));
      small.textContent = current === 'english' ? '' : plain.toUpperCase();
      corner.textContent = showCorner ? face(shifted.text) : '';
      main.textContent = r ? face(r.text) : '';
      k.classList.toggle('named', /^ZW/.test(main.textContent));
      k.classList.toggle('joins', Boolean(r && r.remove));
    }
    for (const c of ['ShiftLeft', 'ShiftRight']) { keyEl(c).classList.toggle('on', Boolean(layer & SHIFT)); keyEl(c).setAttribute('aria-pressed', Boolean(layer & SHIFT)); }
    for (const c of ['AltLeft', 'AltRight']) { keyEl(c).classList.toggle('on', Boolean(layer & OPTION)); keyEl(c).setAttribute('aria-pressed', Boolean(layer & OPTION)); }
  }

  // Keep the caret in the text while a key is tapped.
  $('board').addEventListener('pointerdown', (e) => e.preventDefault());
  $('board').addEventListener('mousedown', (e) => e.preventDefault());
  $('board').addEventListener('click', (e) => {
    const code = e.target.closest('.key')?.dataset.code;
    if (!code) return;
    playing = 0;
    if (/^Shift/.test(code)) latched ^= SHIFT;
    else if (/^Alt/.test(code)) latched ^= OPTION;
    else {
      if (code === 'Backspace') backspace();
      else if (code === 'Enter') { replace(box.selectionStart, box.selectionEnd, '\n'); forget(); }
      else strike(code, held | latched);
      latched = 0;
    }
    draw();
  });

  // ---- practice words ----
  function drawWords() {
    const list = WORDS[current];
    $('practice').hidden = !list || mode === 'long';
    $('words').replaceChildren(...(list || []).map((w) => {
      const b = document.createElement('button');
      b.type = 'button';
      const word = document.createElement('strong'), sound = document.createElement('em'), keys = document.createElement('span');
      word.lang = LANG[current]; word.textContent = w.word;
      sound.textContent = w.sound;
      keys.className = 'keys';
      for (const k of w.keys.split(' ')) { const c = document.createElement('kbd'); c.textContent = k.replace('⇧', 'Shift '); keys.append(c); }
      b.append(word, sound, keys);
      b.addEventListener('click', () => play(w));
      return b;
    }));
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function play(w) {
    const mine = playing = Date.now() + Math.random();
    box.scrollIntoView({ block: 'nearest' });
    box.setSelectionRange(box.value.length, box.value.length);
    forget();
    if (box.value && !/\s$/.test(box.value)) strike('Space', 0);
    for (const k of w.keys.split(' ')) {
      const code = 'Key' + k.at(-1), shift = k.length > 1 ? SHIFT : 0, el = keyEl(code);
      latched = shift;
      draw(); el.classList.add('down');
      await wait(260);
      if (playing !== mine) { el.classList.remove('down'); return; }
      strike(code, shift);
      latched = 0;
      draw();
      await wait(180);
      el.classList.remove('down');
      if (playing !== mine) return;
    }
  }

  // ---- everything else ----
  // On a touch screen the on-screen keys, while shown, replace the phone's own keyboard.
  const touch = matchMedia('(hover: none) and (pointer: coarse)');
  function setInputMode() { box.inputMode = touch.matches && $('show').checked && current !== 'english' ? 'none' : 'text'; }
  function store(key, value) { try { localStorage.setItem('sarasvati-' + key, value); } catch { /* storage may be off */ } }
  function stored(key) { try { return localStorage.getItem('sarasvati-' + key); } catch { return null; } }
  function save() { store('text', box.value); }
  function say(text) { $('status').textContent = text; }

  function hint() {
    say(current === 'english' ? 'Your own keyboard types as usual.'
      : `Numbers type ${current === 'bharati' ? 'Devanagari' : 'Kannada'} digits. Use ${OPTION_NAME} for 0 to 9.`
        + ($('show').checked || touch.matches ? '' : ` Hold Ctrl+${MAC ? 'Option' : 'Alt'}+Shift to see the keyboard.`));
  }

  function pick(id) {
    current = id; playing = 0; latched = 0; forget();
    box.lang = LANG[id];
    store('keyboard', id);
    setInputMode(); hint();
    drawFonts(); drawWords(); draw();
  }

  // Try is the short page with practice words. In Long text the box fills the window.
  function setMode(id) {
    mode = id; playing = 0;
    document.documentElement.classList.toggle('long', id === 'long');
    store('mode', id);
    setSize(0); drawWords();
  }

  function showDesk() {
    const shown = $('show').checked;
    $('desk').hidden = !shown && !peeking;
    $('desk').classList.toggle('peek', !shown && peeking);
  }
  $('show').addEventListener('change', () => {
    store('show', $('show').checked ? 'yes' : 'no');
    latched = 0;
    showDesk(); setInputMode(); hint(); draw();
    box.focus({ preventScroll: true });
  });

  // ---- font ----
  const FONTS = {
    sa: ['Tiro Devanagari Sanskrit', 'Noto Serif Devanagari', 'Noto Sans Devanagari'],
    kn: ['Noto Serif Kannada', 'Tiro Kannada', 'Noto Sans Kannada'],
  };
  const font = {};
  for (const lang of ['sa', 'kn']) font[lang] = FONTS[lang].includes(stored('font-' + lang)) ? stored('font-' + lang) : FONTS[lang][0];
  let script = 'sa';   // the script whose font the menu sets; English keeps the last one
  function drawFonts() {
    if (current !== 'english') script = LANG[current];
    $('font').replaceChildren(...FONTS[script].map((f) => new Option(f, f, false, f === font[script])));
    box.style.fontFamily = `"${font.sa}", "${font.kn}", "Kohinoor Devanagari", "Kannada Sangam MN", "Nirmala UI", serif`;
  }
  $('font').addEventListener('change', () => { font[script] = $('font').value; store('font-' + script, font[script]); drawFonts(); });

  // Each mode keeps its own size, in pixels.
  const MIN = 16, MAX = 72;
  const size = { try: 32, long: 24 };
  for (const m of ['try', 'long']) size[m] = Math.min(MAX, Math.max(MIN, Number(stored('size-' + m)) || size[m]));
  function setSize(step) {
    size[mode] = Math.min(MAX, Math.max(MIN, size[mode] + step));
    box.style.fontSize = size[mode] + 'px';
    $('smaller').disabled = size[mode] === MIN; $('larger').disabled = size[mode] === MAX;
    if (step) { store('size-' + mode, size[mode]); say(`Text size ${size[mode]}.`); }
  }
  $('smaller').addEventListener('click', () => setSize(-2));
  $('larger').addEventListener('click', () => setSize(2));

  // A row of buttons of which one is on, moved through with the arrow keys.
  function radios(name, choose) {
    const all = [...document.querySelectorAll(`[data-${name}]`)];
    const pickOne = (b) => {
      for (const x of all) { x.setAttribute('aria-checked', x === b); x.tabIndex = x === b ? 0 : -1; }
      choose(b.dataset[name]);
    };
    for (const b of all) {
      b.addEventListener('click', () => { pickOne(b); box.focus({ preventScroll: true }); });
      b.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = all[(all.indexOf(b) + step + all.length) % all.length];
        pickOne(next); next.focus();
      });
    }
    return (id) => pickOne(all.find((b) => b.dataset[name] === id) || all[0]);
  }
  $('copy').addEventListener('click', async () => {
    if (!box.value) { say('There is nothing to copy yet.'); return; }
    try { await navigator.clipboard.writeText(box.value); say('Copied.'); } catch {
      box.focus(); box.select();
      say(document.execCommand('copy') ? 'Copied.' : 'The browser blocked copying. The text is selected, so copy it yourself.');
    }
  });
  $('clear').addEventListener('click', () => {
    playing = 0;
    if (box.value) $('sure').showModal(); else say('There is nothing to clear.');
  });
  $('sure-no').addEventListener('click', () => $('sure').close());
  $('sure-yes').addEventListener('click', () => {
    $('sure').close();
    replace(0, box.value.length, '');
    forget(); draw();
    say(`Cleared. Press ${MAC ? 'Command' : 'Ctrl'}+Z in the box to bring it back.`);
  });
  box.addEventListener('input', () => { save(); hint(); });
  box.addEventListener('pointerdown', () => { playing = 0; forget(); });
  document.addEventListener('selectionchange', draw);

  touch.addEventListener('change', setInputMode);
  const start = [radios('pick', pick), radios('mode', setMode)];

  box.value = stored('text') || '';
  $('show').checked = stored('show') !== 'no';
  showDesk();
  start[1](stored('mode') || 'try');
  start[0](stored('keyboard') || 'bharati');
  box.setSelectionRange(box.value.length, box.value.length);
  box.focus({ preventScroll: true });
}
