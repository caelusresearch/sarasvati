// Remembers which keyboard each tab uses and puts the typing script into that tab.
// The only access is activeTab: Chrome grants it for one tab when the person opens the popup or
// presses the shortcut there, and takes it back when the tab goes to another site.
'use strict';

const NAMES = { bharati: 'Bharati', sharada: 'Sharada' };
const FILES = ['layouts.js', 'engine.js', 'type.js'];
const key = (tabId) => 'tab-' + tabId;

async function keyboardOf(tabId) {
  return (await chrome.storage.session.get(key(tabId)))[key(tabId)] || null;
}

// The button shows the letter of the keyboard that is on in the tab, otherwise the lotus.
// Chrome can't pick an icon by theme itself, and this script can't see the theme. The popup and the
// typing script can, and tell it here. The lotus on its tile, the manifest's icon, suits any toolbar.
async function icon(id) {
  const { theme = 'light' } = await chrome.storage.local.get('theme');
  const name = id ? `${id}-${theme}` : theme === 'dark' ? 'dark' : 'tile';
  return Object.fromEntries([16, 32, 48].map((size) => [size, `/icons/${name}-${size}.png`]));
}
async function showKeyboard(tabId, id) {
  await chrome.action.setIcon({ tabId, path: await icon(id) });
  await chrome.action.setTitle({ tabId, title: id ? `Sarasvati: ${NAMES[id]} is on` : 'Sarasvati keyboards' });
}
async function newTheme(theme) {
  if ((await chrome.storage.local.get('theme')).theme === theme) return;
  await chrome.storage.local.set({ theme });
  await showTheme();
}
async function showTheme() {
  await chrome.action.setIcon({ path: await icon(null) });
  for (const tab of await chrome.tabs.query({})) {
    await showKeyboard(tab.id, await keyboardOf(tab.id)).catch(() => {});      // the tab may be gone
  }
}
// Chrome forgets the icon when it closes.
chrome.runtime.onStartup.addListener(showTheme);
chrome.runtime.onInstalled.addListener(showTheme);

// Runs in the page's frames, next to type.js.
function setKeyboard(id) { globalThis.SARASVATI_TYPING?.use(id); }

async function inject(tabId, id) {
  const target = { tabId, allFrames: true };
  if (id) await chrome.scripting.executeScript({ target, files: FILES });
  await chrome.scripting.executeScript({ target, func: setKeyboard, args: [id] });
  await showKeyboard(tabId, id);
}

async function forget(tabId) {
  await chrome.storage.session.remove(key(tabId));
  await showKeyboard(tabId, null).catch(() => {});      // the tab may be gone
}

// Sets a tab's keyboard; null turns it off. Returns false where Chrome allows no extensions.
async function use(tabId, id) {
  // Remember it first, because showTheme may run as soon as the script is in the page.
  if (id) await chrome.storage.session.set({ [key(tabId)]: id });
  else await chrome.storage.session.remove(key(tabId));
  try { await inject(tabId, id); } catch { await forget(tabId); return false; }
  if (id) await chrome.storage.local.set({ last: id });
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
    if (change.status === 'complete') await forget(tabId);
  }
});
chrome.tabs.onRemoved.addListener((tabId) => chrome.storage.session.remove(key(tabId)));

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.ask === 'use') use(message.tabId, message.id).then(reply);
  else if (message.ask === 'keyboard') keyboardOf(message.tabId ?? sender.tab.id).then(reply);
  // A frame got the focus: it may be newer than the last injection.
  else if (message.ask === 'frames') keyboardOf(sender.tab.id).then((id) => id && inject(sender.tab.id, id)).then(() => reply(), () => reply());
  else if (message.ask === 'theme' && /^(light|dark)$/.test(message.theme)) {
    newTheme(message.theme).then(() => reply(), () => reply());
  } else return false;
  return true;
});
