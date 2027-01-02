// Remembers which keyboard each tab uses and puts the typing script into that tab.
// The only access is activeTab: Chrome grants it for one tab when the person opens the popup or
// presses the shortcut there, and takes it back when the tab goes to another site.
'use strict';

const BADGE = { bharati: 'क', sharada: 'ಕ' };
const FILES = ['layouts.js', 'engine.js', 'type.js'];
const key = (tabId) => 'tab-' + tabId;

async function keyboardOf(tabId) {
  return (await chrome.storage.session.get(key(tabId)))[key(tabId)] || null;
}

// Chrome can't pick an icon by theme itself, and this script can't see the theme. The popup and the
// typing script can, and tell it here. The tile, also the manifest's icon, shows on any toolbar.
async function showTheme(theme) {
  const dark = theme === 'dark';
  const path = Object.fromEntries([16, 32, 48].map((size) => [size, `/icons/${dark ? 'dark' : 'tile'}-${size}.png`]));
  await chrome.action.setIcon({ path });
  await chrome.action.setBadgeBackgroundColor({ color: dark ? '#b4c2f4' : '#070d59' });
  await chrome.action.setBadgeTextColor({ color: dark ? '#17161a' : '#ffffff' });
}
// Chrome forgets the icon when it closes.
async function restoreTheme() {
  const { theme } = await chrome.storage.local.get('theme');
  if (theme) await showTheme(theme);
}
chrome.runtime.onStartup.addListener(restoreTheme);
chrome.runtime.onInstalled.addListener(restoreTheme);

// Runs in the page's frames, next to type.js.
function setKeyboard(id) { globalThis.SARASVATI_TYPING?.use(id); }

async function inject(tabId, id) {
  const target = { tabId, allFrames: true };
  if (id) await chrome.scripting.executeScript({ target, files: FILES });
  await chrome.scripting.executeScript({ target, func: setKeyboard, args: [id] });
  await chrome.action.setBadgeText({ tabId, text: BADGE[id] || '' });
}

// Sets a tab's keyboard; null turns it off. Returns false where Chrome allows no extensions.
async function use(tabId, id) {
  try { await inject(tabId, id); } catch {
    await chrome.storage.session.remove(key(tabId));
    return false;
  }
  if (id) {
    await chrome.storage.session.set({ [key(tabId)]: id });
    await chrome.storage.local.set({ last: id });
  } else await chrome.storage.session.remove(key(tabId));
  return true;
}

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'toggle' || !tab) return;
  const on = await keyboardOf(tab.id);
  const { last = 'bharati' } = await chrome.storage.local.get('last');
  await use(tab.id, on ? null : last);
});

// A new page on the same site needs the script again. On another site the access is gone, so the
// injection fails and the keyboard is off there.
chrome.tabs.onUpdated.addListener(async (tabId, change) => {
  if (!change.status) return;
  const id = await keyboardOf(tabId);
  if (!id) return;
  try { await inject(tabId, id); } catch {
    if (change.status === 'complete') await chrome.storage.session.remove(key(tabId));
  }
});
chrome.tabs.onRemoved.addListener((tabId) => chrome.storage.session.remove(key(tabId)));

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.ask === 'use') use(message.tabId, message.id).then(reply);
  else if (message.ask === 'keyboard') keyboardOf(message.tabId ?? sender.tab.id).then(reply);
  // A frame got the focus: it may be newer than the last injection.
  else if (message.ask === 'frames') keyboardOf(sender.tab.id).then((id) => id && inject(sender.tab.id, id)).then(() => reply(), () => reply());
  else if (message.ask === 'theme' && /^(light|dark)$/.test(message.theme)) {
    Promise.all([showTheme(message.theme), chrome.storage.local.set({ theme: message.theme })]).then(() => reply(), () => reply());
  } else return false;
  return true;
});
