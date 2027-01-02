// Types into the page's own text boxes. background.js puts it, with layouts.js and engine.js, into
// every frame it may reach of a tab where the keyboard is on. It reads only the text just before
// the cursor, to join a vowel to its consonant, and keeps and sends nothing.
'use strict';
if (!globalThis.SARASVATI_TYPING) {
  const { SHIFT, OPTION, CAPS, press } = globalThis.SarasvatiEngine;
  const LAYOUTS = globalThis.SARASVATI_LAYOUTS;
  const MAC = /Mac/.test(navigator.platform);
  const FIREFOX = chrome.runtime.getURL('').startsWith('moz-');

  let layout = null;      // null when the keyboard is off
  let pending = null;     // { target, state, text }: what the last key left waiting for a vowel
  let typing = false;     // true while this script changes the text
  let rightAlt = false;

  const forget = () => { if (!typing) pending = null; };

  // Passwords, e-mail addresses, numbers and the like keep the ordinary keyboard.
  function editable(el) {
    if (!(el instanceof Element)) return false;
    if (el.localName === 'textarea' || (el.localName === 'input' && /^(text|search)$/.test(el.type))) return !el.readOnly && !el.disabled;
    return el.isContentEditable || el.ownerDocument.designMode === 'on';
  }

  // The text before the cursor, or null if text is selected.
  function before(el) {
    if (el.localName === 'textarea' || el.localName === 'input') {
      return el.selectionStart === el.selectionEnd ? el.value.slice(0, el.selectionStart) : null;
    }
    const root = el.getRootNode();
    const selection = (root.getSelection ? root : document).getSelection();
    if (!selection?.isCollapsed) return null;
    let node = selection.focusNode, offset = selection.focusOffset;
    while (node && node.nodeType !== Node.TEXT_NODE) {
      node = node.childNodes[offset - 1];
      offset = node?.nodeType === Node.TEXT_NODE ? node.length : node?.childNodes.length;
    }
    return node ? node.data.slice(0, offset) : '';
  }

  // The state left by the last key, or -1 if the cursor is no longer just after its text.
  function state(el) {
    if (pending?.target !== el) return -1;
    const text = before(el);
    if (text === null) return -1;
    // Google Docs and some code editors catch the typing in a hidden box, which doesn't show it.
    const hidden = !text || text === pending.text;
    return hidden || text.endsWith(layout.terminators[pending.state]) ? pending.state : -1;
  }

  // Google Docs' hidden box, in browsers without EditContext.
  const googleDocs = (el) => !!el.ownerDocument.defaultView?.frameElement?.classList.contains('docs-texteventtarget-iframe');

  // Makes one change the way the browser does for a real key. Editors such as Slate and Draft.js
  // make the change themselves when they hear of it, and cancel the event. execCommand does the
  // rest and keeps undo working. In Firefox it also sends these two events when an extension calls
  // it; in Chrome it doesn't.
  function edit(el, inputType, data) {
    typing = true;
    try {
      const init = { inputType, data, bubbles: true, cancelable: true, composed: true };
      if (!FIREFOX && !el.dispatchEvent(new InputEvent('beforeinput', init))) return;
      if (data === null) {
        // Google Docs deletes only when it hears the Backspace key.
        if (el.editContext || googleDocs(el)) el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', code: 'Backspace', keyCode: 8, bubbles: true, cancelable: true, composed: true }));
        else document.execCommand('delete');
        return;
      }
      if (FIREFOX) { document.execCommand('insertText', false, data); return; }
      const event = document.createEvent('TextEvent');
      event.initTextEvent('textInput', true, true, window, data);
      if (el.dispatchEvent(event)) document.execCommand('insertText', false, data);
    } finally { typing = false; }
  }

  function optionDown(e) {
    if (MAC) return e.altKey && !e.ctrlKey;
    return e.getModifierState('AltGraph') || (rightAlt && e.altKey) || (e.ctrlKey && e.altKey);
  }

  function onKey(e) {
    if (e.code === 'AltRight') rightAlt = true;
    const el = e.composedPath()[0];
    // The extension was updated or removed and this copy was left behind.
    if (!chrome.runtime?.id) layout = null;
    if (!layout || !e.isTrusted || e.defaultPrevented || !editable(el)) return;
    if (/^(Shift|Alt|Control|Meta|CapsLock)/.test(e.code)) {
      // Windows would otherwise move to the browser's menu when right Alt is released.
      if (e.code === 'AltRight' && !MAC) e.preventDefault();
      return;
    }
    const option = optionDown(e);
    const shortcut = e.metaKey || ((e.ctrlKey || e.altKey) && !option);
    const layer = (e.shiftKey ? SHIFT : 0) | (option ? OPTION : 0) | (e.getModifierState('CapsLock') ? CAPS : 0);
    const now = state(el);
    // The numeric keypad stays with the browser, because it is arrow keys when Num Lock is off.
    const r = e.isComposing || shortcut || /^Numpad/.test(e.code) ? null : press(layout, now, e.code, layer);
    if (!r) { forget(); return; }

    // A vowel sign usually only adds to the consonant, so keep what stays the same.
    const old = r.remove ? layout.terminators[now] : '';
    let same = 0;
    while (same < old.length && old[same] === r.text[same]) same++;
    const text = r.text.slice(same), remove = [...old.slice(same)].length;

    // The browser can type it itself, or it is a Ctrl+Alt shortcut that the layout doesn't use.
    if (!remove && ((!option && text === e.key && r.state < 0) || (!text && e.ctrlKey))) { forget(); return; }
    e.preventDefault();
    // Deleting takes one character at a time, as Backspace does.
    for (let i = 0; i < remove; i++) edit(el, 'deleteContentBackward', null);
    // Lexical finishes a deletion only after this event, so let it do that before adding the text.
    if (text && remove) queueMicrotask(() => edit(el, 'insertText', text));
    else if (text) edit(el, 'insertText', text);
    pending = r.state < 0 ? null : { target: el, state: r.state, text: before(el) };
  }

  addEventListener('keydown', onKey, true);
  addEventListener('keyup', (e) => { if (e.code === 'AltRight') rightAlt = false; }, true);
  addEventListener('pointerdown', forget, true);
  addEventListener('input', forget, true);
  addEventListener('blur', (e) => {
    forget();
    if (e.target !== window) return;
    rightAlt = false;
    // The focus may have gone into a frame that the page added later.
    if (layout && chrome.runtime?.id) setTimeout(() => {
      if (/^i?frame$/.test(document.activeElement?.localName)) chrome.runtime.sendMessage({ ask: 'frames' }).catch(() => {});
    });
  }, true);
  // Back and Forward can bring back a page as it was, so ask whether the keyboard is still on.
  addEventListener('pageshow', (e) => {
    if (e.persisted && chrome.runtime?.id) chrome.runtime.sendMessage({ ask: 'keyboard' }).then(use, () => {});
  });

  // Tell background.js which icon suits the browser's theme.
  if (window === top) {
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const tell = () => { if (chrome.runtime?.id) chrome.runtime.sendMessage({ ask: 'theme', theme: dark.matches ? 'dark' : 'light' }).catch(() => {}); };
    dark.addEventListener('change', tell);
    tell();
  }

  // Called again when the page gains a frame, so a key waiting for its vowel must survive that.
  const use = (id) => {
    const next = LAYOUTS[id] || null;
    if (next !== layout) pending = null;
    layout = next;
  };
  globalThis.SARASVATI_TYPING = { use };
}
