import { lookup } from './dict.js';

const POS = { n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb' };
const card = () => document.querySelector('#dict-card');

/** The word under a point in a document (iframe-local coordinates). */
export function wordAt(doc, x, y) {
  const w = wordAtRaw(doc, x, y);
  if (w) return w;
  // WebKit may not hit-test text under user-select:none; retry with it briefly enabled.
  const st = doc.createElement('style');
  st.textContent = '*{-webkit-user-select:text!important;user-select:text!important}';
  doc.head.append(st);
  try { return wordAtRaw(doc, x, y); } finally { st.remove(); }
}

function wordAtRaw(doc, x, y) {
  let node, offset;
  if (doc.caretPositionFromPoint) {
    const p = doc.caretPositionFromPoint(x, y);
    if (p) { node = p.offsetNode; offset = p.offset; }
  } else if (doc.caretRangeFromPoint) {
    const r = doc.caretRangeFromPoint(x, y);
    if (r) { node = r.startContainer; offset = r.startOffset; }
  }
  if (!node || node.nodeType !== 3) return '';
  const s = node.data;
  const isW = (c) => /[\p{L}\p{N}'’-]/u.test(c);
  let a = offset, b = offset;
  if (a > 0 && !isW(s[a] || '') && isW(s[a - 1])) a--; // caret just after a word
  while (a > 0 && isW(s[a - 1])) a--;
  while (b < s.length && isW(s[b])) b++;
  return s.slice(a, b).replace(/^['’-]+|['’-]+$/g, '');
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function senseList(senses, limit) {
  const ol = el('ol');
  for (const [p, g] of senses.slice(0, limit)) {
    const li = el('li');
    li.append(el('span', 'pos', POS[p] || p), ` — ${g}`);
    ol.append(li);
  }
  return ol;
}

export const isCardOpen = () => !card().hidden;
export function closeCard() { card().hidden = true; }

export async function showDefinition(word) {
  const c = card();
  if (!word) return;
  c.replaceChildren(el('div', 'w', word));
  c.hidden = false;
  let r = null;
  try { r = await lookup(word); } catch (e) { console.warn(e); }
  if (c.hidden) return;
  if (!r) { c.replaceChildren(el('p', null, `No definition found for “${word}”.`)); return; }
  const parts = [r, ...(r.base ? [r.base] : [])];
  const total = parts.reduce((n, p) => n + p.senses.length, 0);
  const draw = (all) => {
    c.replaceChildren();
    for (const p of parts) {
      c.append(el('div', 'w', p.word), senseList(p.senses, all ? 99 : 3));
    }
    if (!all && parts.some((p) => p.senses.length > 3)) {
      const more = el('button', 'more', `More (${total})`);
      more.addEventListener('click', (e) => { e.stopPropagation(); draw(true); });
      c.append(more);
    }
  };
  draw(false);
}
