import { initLibrary, renderLibrary, addFiles } from './library.js';
import { loadSettings } from './settings.js';
import { initSettingsPanel, openSettings } from './settings-panel.js';
import { wordAt, showDefinition, closeCard, isCardOpen } from './dict-card.js';
import { initNav, bindNav, render as renderNav } from './nav-panel.js';

const $ = (s) => document.querySelector(s);
let reader = null;

export function showMenu(show) { $('#menu').hidden = !show; }

// Files shared from Android's share sheet (stashed by the service worker).
async function importShared() {
  try {
    const cache = await caches.open('paper-reader-shared');
    const files = [];
    for (const req of await cache.keys()) {
      const res = await cache.match(req);
      files.push(new File([await res.blob()], decodeURIComponent(res.headers.get('x-name') || 'book.epub')));
      await cache.delete(req);
    }
    if (files.length) await addFiles(files);
  } catch (e) { console.warn('shared import', e); }
}

async function route() {
  if (location.hash === '#/shared') { await importShared(); location.replace('#/'); return; }
  const m = location.hash.match(/^#\/read\/([0-9a-f]{64})$/);
  showMenu(false);
  $('#toc').hidden = true;
  closeCard();
  if (reader) { reader.close(); reader = null; }
  if (m) {
    $('#library').hidden = true;
    $('#reader').hidden = false;
    const { openReader } = await import('./reader.js');
    reader = await openReader($('#reader'), m[1]);
    if (!reader) return;
    const r = reader;
    r.onMenu(() => { renderNav(); openSettings(r.settings, (s) => r.applySettings(s)); });
    r.onPages(() => renderNav());
    bindNav(r);
    r.onTurn(({ refresh }) => { if (refresh) einkFlash(); });
    r.onLongPress(({ doc, x, y }) => { if (doc) showDefinition(wordAt(doc, x, y)); });
    r.onTapGuard(() => { if (isCardOpen()) { closeCard(); return true; } return false; });
    return;
  }
  $('#reader').hidden = true;
  $('#library').hidden = false;
  await renderLibrary($('#library'));
}

$('#to-library').addEventListener('click', () => { location.hash = '#/'; });
$('#menu-close').addEventListener('click', () => showMenu(false));
$('#menu .veil').addEventListener('click', () => showMenu(false));

// E-ink style refresh: ink-coloured frame, then paper, then gone. No CSS transitions.
function einkFlash() {
  const f = $('#flash');
  f.classList.remove('light');
  f.hidden = false;
  setTimeout(() => { f.classList.add('light'); }, 80);
  setTimeout(() => { f.hidden = true; f.classList.remove('light'); }, 140);
}

// "Open with Paper Reader" for .epub files (installed app, where supported).
if ('launchQueue' in window) {
  window.launchQueue.setConsumer(async (params) => {
    if (!params.files?.length) return;
    const files = await Promise.all(params.files.map((h) => h.getFile()));
    await addFiles(files);
    if (!reader) await renderLibrary($('#library'));
  });
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('sw', e));
}

initSettingsPanel(loadSettings());
initNav();
initLibrary($('#library'));
window.addEventListener('hashchange', route);
route();
