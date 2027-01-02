// The window under the toolbar button: pick the keyboard for the current tab.
'use strict';
(async () => {
  const status = document.getElementById('status');
  const radios = [...document.querySelectorAll('input')];
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const now = await chrome.runtime.sendMessage({ ask: 'keyboard', tabId: tab.id });
  const show = (id) => { for (const r of radios) r.checked = r.value === (id || ''); };
  show(now);
  radios.find((r) => r.checked).focus();

  async function choose(id, close) {
    if (await chrome.runtime.sendMessage({ ask: 'use', tabId: tab.id, id: id || null })) {
      if (close) window.close();
    } else {
      show(null);
      status.textContent = "Chrome doesn't let extensions type on this page. Try it on an ordinary website.";
    }
  }
  for (const r of radios) {
    r.addEventListener('change', () => choose(r.value, false));
    // A click also closes the window, so that the typing can go on. The arrow keys leave it open.
    r.addEventListener('click', (e) => { if (e.detail) choose(r.value, true); });
    r.addEventListener('keydown', (e) => { if (e.key === 'Enter') choose(r.value, true); });
  }

  const toggle = (await chrome.commands.getAll()).find((c) => c.name === 'toggle');
  if (toggle?.shortcut) {
    document.querySelector('#shortcut kbd').textContent = toggle.shortcut;
    document.getElementById('shortcut').hidden = false;
  }
})();
