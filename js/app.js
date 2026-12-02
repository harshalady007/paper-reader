import { initLibrary, renderLibrary } from './library.js';

const $ = (s) => document.querySelector(s);
let reader = null;

export function showMenu(show) { $('#menu').hidden = !show; }

async function route() {
  const m = location.hash.match(/^#\/read\/([0-9a-f]{64})$/);
  showMenu(false);
  if (reader) { reader.close(); reader = null; }
  if (m) {
    $('#library').hidden = true;
    $('#reader').hidden = false;
    const { openReader } = await import('./reader.js');
    reader = await openReader($('#reader'), m[1]);
    if (!reader) return;
    reader.onMenu(() => showMenu(true));
    return;
  }
  $('#reader').hidden = true;
  $('#library').hidden = false;
  await renderLibrary($('#library'));
}

$('#to-library').addEventListener('click', () => { location.hash = '#/'; });
$('#menu-close').addEventListener('click', () => showMenu(false));
$('#menu .veil').addEventListener('click', () => showMenu(false));

initLibrary($('#library'));
window.addEventListener('hashchange', route);
route();
