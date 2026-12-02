import { initLibrary, renderLibrary } from './library.js';

const $ = (s) => document.querySelector(s);
let reader = null;

async function route() {
  const m = location.hash.match(/^#\/read\/([0-9a-f]{64})$/);
  if (reader) { reader.close(); reader = null; }
  if (m) {
    $('#library').hidden = true;
    $('#reader').hidden = false;
    const { openReader } = await import('./reader.js').catch(() => ({}));
    if (openReader) reader = await openReader($('#reader'), m[1]);
    return;
  }
  $('#reader').hidden = true;
  $('#library').hidden = false;
  await renderLibrary($('#library'));
}

initLibrary($('#library'));
window.addEventListener('hashchange', route);
route();
