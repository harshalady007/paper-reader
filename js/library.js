import * as db from './db.js';
import { toast, confirmBox, withTimeout } from './ui.js';

export const OPEN_ERROR = "This book can't be opened. It may be DRM-protected or damaged.";
const coverUrls = [];

// Fast structural check before handing the file to epub.js.
async function validate(buf) {
  const zip = await window.JSZip.loadAsync(buf);
  if (!zip.file('META-INF/container.xml')) throw new Error('not an epub');
  const enc = zip.file('META-INF/encryption.xml');
  if (enc) {
    const xml = await enc.async('string');
    // Font obfuscation is harmless; any other encryption means DRM.
    const algs = [...xml.matchAll(/Algorithm="([^"]+)"/g)].map((m) => m[1]);
    if (algs.some((a) => !/idpf\.org\/2008\/embedding|ns\.adobe\.com\/pdf\/enc#RC/.test(a))) throw new Error('drm');
  }
  if (zip.file('META-INF/rights.xml')) throw new Error('drm');
}

async function readMeta(buf, fallbackTitle) {
  await validate(buf);
  const book = window.ePub(buf);
  try {
    await withTimeout(book.opened, 15000);
    if (!book.spine || !book.spine.length) throw new Error('empty spine');
    const md = await book.loaded.metadata;
    let cover = null;
    try {
      const url = await book.coverUrl();
      if (url) cover = await (await fetch(url)).blob();
    } catch { cover = null; }
    return { title: (md.title || fallbackTitle).trim(), author: (md.creator || '').trim(), cover };
  } finally {
    try { book.destroy(); } catch { /* ignore */ }
  }
}

export async function addFiles(files) {
  let added = 0; const failed = [];
  for (const f of Array.from(files)) {
    try {
      const buf = await f.arrayBuffer();
      const id = await db.bookId(buf);
      const meta = await readMeta(buf, f.name.replace(/\.epub$/i, ''));
      const existing = (await db.listBooks()).find((b) => b.id === id);
      await db.putBook({ id, ...meta, file: buf, addedAt: existing?.addedAt ?? Date.now() });
      added++;
    } catch (e) {
      console.warn('add failed', f.name, e);
      failed.push(f.name);
    }
  }
  if (failed.length) toast(OPEN_ERROR);
  if (added) navigator.storage?.persist?.().catch(() => {});
  return { added, failed };
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function card(b, onChange) {
  const c = el('button', 'card');
  c.type = 'button';
  c.dataset.id = b.id;
  if (b.cover) {
    const img = el('img', 'cover');
    const u = URL.createObjectURL(b.cover);
    coverUrls.push(u);
    img.src = u; img.alt = '';
    c.append(img);
  } else {
    const ph = el('div', 'cover-placeholder');
    ph.append(el('b', null, b.title), el('i', null, b.author || ''));
    c.append(ph);
  }
  c.append(el('div', 't', b.title));
  if (b.author) c.append(el('div', 'a', b.author));
  c.append(el('div', 'p', b.progress != null ? `${Math.round(b.progress * 100)}%` : 'New'));

  // Long-press (600 ms) to remove; a normal tap opens.
  let timer = null, longPressed = false, sx = 0, sy = 0;
  c.addEventListener('pointerdown', (e) => {
    longPressed = false; sx = e.clientX; sy = e.clientY;
    timer = setTimeout(async () => {
      longPressed = true;
      if (await confirmBox(`Remove “${b.title}” from this phone?`)) { await db.deleteBook(b.id); onChange(); }
    }, 600);
  });
  const cancel = () => clearTimeout(timer);
  c.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); });
  c.addEventListener('pointerup', cancel);
  c.addEventListener('pointercancel', cancel);
  c.addEventListener('contextmenu', (e) => e.preventDefault());
  c.addEventListener('click', (e) => {
    if (longPressed) { e.preventDefault(); return; }
    location.hash = `#/read/${b.id}`;
  });
  return c;
}

export async function renderLibrary(root) {
  const grid = root.querySelector('#grid');
  coverUrls.splice(0).forEach((u) => URL.revokeObjectURL(u));
  const books = await db.listBooks();
  grid.replaceChildren(...books.map((b) => card(b, () => renderLibrary(root))));
  root.querySelector('#empty').hidden = books.length > 0;
}

export function initLibrary(root) {
  const input = root.querySelector('#file-input');
  input.addEventListener('change', async () => {
    const files = [...input.files];
    input.value = '';
    if (!files.length) return;
    await addFiles(files);
    await renderLibrary(root);
  });
}
