// Typing engine for the online keyboards. It has no dependencies and doesn't touch the page,
// so the page and tests/online.js run the same code. Tables: scripts/build_online.py.
(function (root) {
  'use strict';

  const SHIFT = 1, OPTION = 2, CAPS = 4;

  // What one key does. `state` is the pending state left by the previous key, or -1.
  // Returns null when the layout has no such key (the browser should handle it), otherwise
  // { remove, text, state }: delete `remove` UTF-16 units before the caret, then insert `text`.
  function press(layout, state, code, layer) {
    const next = state >= 0 && layout.states[state][code]?.[layer];
    if (next) return { remove: layout.terminators[state].length, text: next[0], state: next[1] };
    const first = layout.keys[code]?.[layer];
    return first ? { remove: 0, text: first[0], state: first[1] } : null;
  }

  // The text a whole key sequence types: [[code, layer], ...].
  function type(layout, keys) {
    let text = '', state = -1;
    for (const [code, layer] of keys) {
      const r = press(layout, state, code, layer);
      if (!r) { state = -1; continue; }
      text = text.slice(0, text.length - r.remove) + r.text;
      state = r.state;
    }
    return text;
  }

  root.SarasvatiEngine = { SHIFT, OPTION, CAPS, press, type };
})(globalThis);
