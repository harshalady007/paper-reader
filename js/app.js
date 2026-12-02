import { initLibrary, renderLibrary } from './library.js';
import { loadSettings } from './settings.js';
import { initSettingsPanel, openSettings } from './settings-panel.js';
import { wordAt, showDefinition, closeCard, isCardOpen } from './dict-card.js';

const $ = (s) => document.querySelector(s);
let reader = null;

export function showMenu(show) { $('#menu').hidden = !show; }

async function route() {
  const m = location.hash.match(/^#\/read\/([0-9a-f]{64})$/);
  showMenu(false);
  closeCard();
  if (reader) { reader.close(); reader = null; }
  if (m) {
    $('#library').hidden = true;
    $('#reader').hidden = false;
    const { openReader } = await import('./reader.js');
    reader = await openReader($('#reader'), m[1]);
    if (!reader) return;
    const r = reader;
    r.onMenu(() => openSettings(r.settings, (s) => r.applySettings(s)));
    r.onTurn(() => { if (r.settings.einkFlash) einkFlash(); });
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

initSettingsPanel(loadSettings());
initLibrary($('#library'));
window.addEventListener('hashchange', route);
route();
