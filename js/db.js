// On-device storage: IndexedDB "paper-reader" v1, stores "books" and "meta".
let dbp;
function open() {
  dbp ??= new Promise((resolve, reject) => {
    const r = indexedDB.open('paper-reader', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('books', { keyPath: 'id' });
      r.result.createObjectStore('meta', { keyPath: 'id' });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return dbp;
}
const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function tx(stores, mode, fn) {
  const d = await open();
  const t = d.transaction(stores, mode);
  const done = new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  const out = await fn(...[].concat(stores).map((s) => t.objectStore(s)));
  await done;
  return out;
}

export async function bookId(buf) {
  const h = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const putBook = (b) => tx('books', 'readwrite', (s) => req(s.put(b)));

export async function listBooks() {
  const [books, metas] = await tx(['books', 'meta'], 'readonly', (b, m) => Promise.all([req(b.getAll()), req(m.getAll())]));
  const meta = new Map(metas.map((m) => [m.id, m]));
  return books
    .map(({ file, ...b }) => ({ ...b, lastOpenedAt: meta.get(b.id)?.lastOpenedAt, progress: meta.get(b.id)?.progress }))
    .sort((a, b) => (b.lastOpenedAt ?? b.addedAt) - (a.lastOpenedAt ?? a.addedAt));
}

export async function getBookFile(id) {
  const b = await tx('books', 'readonly', (s) => req(s.get(id)));
  return b ? b.file : null;
}

export const deleteBook = (id) => tx(['books', 'meta'], 'readwrite', (b, m) => Promise.all([req(b.delete(id)), req(m.delete(id))]));

async function patchMeta(id, patch) {
  return tx('meta', 'readwrite', async (s) => {
    const cur = (await req(s.get(id))) || { id };
    return req(s.put({ ...cur, ...patch }));
  });
}
export const savePosition = (id, cfi, progress) => patchMeta(id, { cfi, progress, lastOpenedAt: Date.now() });
export const savePageMap = (id, map) => patchMeta(id, { pageMap: map });
export const saveLocations = (id, json) => patchMeta(id, { locations: json });
export async function getMeta(id) {
  const m = await tx('meta', 'readonly', (s) => req(s.get(id)));
  if (!m) return {};
  const { id: _, ...rest } = m;
  return rest;
}
