import * as db from './db.js';
import { loadSettings } from './settings.js';
import { bookRules, rulesToCss, fontFaceCss, MARGINS, SIXTEEN_LEVELS_SVG } from './themes.js';
import { showGhost, clearGhost } from './ghost.js';
import { globalPage, locate, total, layoutKey } from './pages.js';
import { measurePages } from './pagemap.js';
import { zoneFor, swipeAction } from './zones.js';
import { toast } from './ui.js';
import { OPEN_ERROR } from './library.js';

const FONT_CSS = fontFaceCss(new URL('../', import.meta.url));

/**
 * Open a book in the reader view.
 * @returns {Promise<{next():Promise, prev():Promise, applySettings(s):void, close():void, onMenu(cb):void, onTurn(cb):void, onLongPress(cb):void, rendition:any}>}
 */
export async function openReader(root, id) {
  const viewer = root.querySelector('#viewer');
  const header = root.querySelector('#header');
  const footer = root.querySelector('#footer');
  viewer.replaceChildren();
  header.textContent = '';
  footer.textContent = '';

  const buf = await db.getBookFile(id);
  if (!buf) { location.hash = '#/'; return null; }
  const meta = await db.getMeta(id);
  const listed = (await db.listBooks()).find((b) => b.id === id);
  header.textContent = listed?.title || '';

  let settings = loadSettings();
  const book = window.ePub(buf);
  applyMargins(settings);
  const rendition = book.renderTo(viewer, {
    flow: 'paginated', spread: 'none', width: '100%', height: '100%', allowScriptedContent: false,
  });

  let menuCb = () => {}, turnCb = () => {}, longPressCb = null, tapGuard = () => false;
  let closed = false;
  let lastCfi = meta.cfi || null;
  let progress = meta.progress ?? 0;
  let saveTimer = null;
  let suppressClick = false;
  const ac = new AbortController();
  const sig = { signal: ac.signal };

  function applyMargins(s) {
    viewer.style.paddingLeft = viewer.style.paddingRight = MARGINS[s.margin];
  }
  const css = () => rulesToCss(bookRules(settings));

  rendition.hooks.content.register((contents) => {
    const doc = contents.document;
    // hyphens:auto needs a language; many EPUBs only declare it in the package.
    if (!doc.documentElement.lang) doc.documentElement.lang = book.packaging?.metadata?.language || 'en';
    const fonts = doc.createElement('style');
    fonts.textContent = FONT_CSS;
    const style = doc.createElement('style');
    style.id = 'paper-reader-style';
    style.textContent = css();
    doc.head.append(fonts, style);
    doc.body.insertAdjacentHTML('beforeend', SIXTEEN_LEVELS_SVG);
    wireInput(doc, doc.defaultView.frameElement);
    // Web fonts reflow the text after first layout; re-anchor once they're in.
    doc.fonts?.ready.then(() => { if (!closed && anchorCfi) displayAt(anchorCfi); });
  });

  // ----- input -----
  function act(action) {
    if (action === 'next') return next();
    if (action === 'prev') return prev();
    if (action === 'menu') return menuCb();
  }
  function toViewport(frameEl, x, y) {
    if (!frameEl) return [x, y];
    const r = frameEl.getBoundingClientRect();
    return [r.left + x, r.top + y];
  }
  function wireInput(target, frameEl) {
    let sx = 0, sy = 0, st = 0, lpTimer = null, moved = false;
    target.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      sx = t.clientX; sy = t.clientY; st = Date.now(); moved = false;
      clearTimeout(lpTimer);
      if (longPressCb && e.touches.length === 1) {
        lpTimer = setTimeout(() => {
          suppressClick = true;
          longPressCb({ doc: target.nodeType === 9 ? target : null, x: sx, y: sy, frameEl });
        }, 500);
      }
    }, { passive: true, signal: ac.signal });
    target.addEventListener('touchmove', (e) => {
      const t = e.touches[0];
      if (Math.hypot(t.clientX - sx, t.clientY - sy) > 10) { moved = true; clearTimeout(lpTimer); }
    }, { passive: true, signal: ac.signal });
    target.addEventListener('touchend', (e) => {
      clearTimeout(lpTimer);
      // Some browsers send no click after a long-press/swipe: don't swallow the next real tap.
      if (suppressClick) setTimeout(() => { suppressClick = false; }, 400);
      const t = e.changedTouches[0];
      const a = swipeAction(t.clientX - sx, t.clientY - sy);
      if (a && moved && Date.now() - st < 800 && !tapGuard()) { suppressClick = true; act(a); }
    }, sig);
    target.addEventListener('click', (e) => {
      if (suppressClick) { suppressClick = false; return; }
      if (tapGuard()) return;
      if (e.target.closest && e.target.closest('#menu, #dict-card')) return;
      const [x, y] = toViewport(frameEl, e.clientX, e.clientY);
      act(zoneFor(x, y, window.innerWidth, window.innerHeight));
    }, sig);
    target.addEventListener('contextmenu', (e) => e.preventDefault(), sig);
    target.addEventListener('keydown', onKey, sig);
  }
  function onKey(e) {
    if (!document.querySelector('#menu').hidden) return;
    if (e.key === 'Escape') { tapGuard(); return; }
    if (['ArrowRight', 'PageDown', ' ', 'AudioVolumeDown'].includes(e.key)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'PageUp', 'AudioVolumeUp'].includes(e.key)) { e.preventDefault(); prev(); }
  }
  // Taps in the margins/header/footer (outside the book iframe).
  wireInput(root, null);
  window.addEventListener('keydown', onKey, sig);

  // ----- navigation -----
  let turning = Promise.resolve();
  // E-ink refresh rhythm: flash on every turn if einkFlash; with ghosting, a faint
  // after-image of the previous page builds up until a refresh every 6th turn.
  let turnCount = 0;
  function captureGhost() {
    try {
      const loc = rendition.currentLocation();
      const c = rendition.getContents()[0];
      if (!loc?.start || !c) return;
      const a = c.range(loc.start.cfi), b = c.range(loc.end.cfi);
      const r = c.document.createRange();
      r.setStart(a.startContainer, a.startOffset);
      r.setEnd(b.endContainer, b.endOffset);
      showGhost(root, viewer, r.cloneContents(), css(), c.document.body);
    } catch (e) { console.warn('ghost', e); }
  }
  function beforeTurn() {
    anchorCfi = null;
    turnCount++;
    const refresh = settings.einkFlash || (settings.ghosting && turnCount % 6 === 0);
    if (refresh || !settings.ghosting) clearGhost(root);
    else captureGhost();
    turnCb({ refresh });
  }
  function next() { beforeTurn(); return (turning = turning.then(() => rendition.next())); }
  function prev() { beforeTurn(); return (turning = turning.then(() => rendition.prev())); }

  // ----- book-wide pages, footer, saving -----
  let counts = null;          // pages per spine item, for the current layout
  let lastLoc = null;
  let pagesCb = () => {};
  const curPage = () => (counts && lastLoc?.start?.displayed ? globalPage(counts, lastLoc.start.index, lastLoc.start.displayed.page) : null);
  function renderFooter() {
    const n = curPage();
    if (n == null) { footer.innerHTML = ''; return; }
    const T = total(counts);
    progress = T > 1 ? (n - 1) / (T - 1) : 1;
    footer.innerHTML = `<span class="l">Page ${n} of ${T}</span><span class="r">${Math.round(progress * 100)}%</span>`;
  }
  function flushSave() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (lastCfi) return db.savePosition(id, lastCfi, progress);
  }
  rendition.on('relocated', (loc) => {
    lastCfi = loc.start.cfi;
    lastLoc = loc;
    renderFooter();
    pagesCb();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 500);
  });
  const onVis = () => { if (document.visibilityState === 'hidden') flushSave(); };
  document.addEventListener('visibilitychange', onVis, sig);
  window.addEventListener('pagehide', onVis, sig);

  // epub.js can land one page early when a saved page-start CFI sits on a column
  // boundary; step forward while the saved spot is past the visible page's end.
  let anchorCfi = null; // where the reader should be after any re-layout (fonts, settings)
  async function displayAt(cfi) {
    anchorCfi = cfi || null;
    await rendition.display(cfi || undefined);
    if (!cfi) return;
    const cmp = new window.ePub.CFI();
    for (let i = 0; i < 3; i++) {
      const cur = rendition.currentLocation();
      if (!cur?.end?.cfi || cmp.compare(cfi, cur.end.cfi) <= 0) break;
      await rendition.next();
    }
  }

  try {
    await book.opened;
    await displayAt(meta.cfi);
  } catch (e) {
    console.warn(e);
    toast(OPEN_ERROR);
    location.hash = '#/';
    return null;
  }

  // Count pages for this layout (cached per book + layout); recount after changes.
  let measureRun = 0;
  async function ensurePages() {
    const run = ++measureRun;
    const key = layoutKey(settings, viewer.clientWidth, viewer.clientHeight);
    const cached = (await db.getMeta(id)).pageMap;
    if (cached?.key === key) counts = cached.counts;
    else {
      counts = null;
      renderFooter();
      pagesCb();
      const c = await measurePages(buf, viewer, css(), FONT_CSS, () => closed || run !== measureRun);
      if (!c || closed || run !== measureRun) return;
      counts = c;
      db.savePageMap(id, { key, counts: c });
    }
    renderFooter();
    pagesCb();
  }
  ensurePages().catch((e) => console.warn('pages', e));

  function chapterTitle(sec) {
    const toc = [];
    const walk = (items) => items.forEach((t) => { toc.push(t); if (t.subitems?.length) walk(t.subitems); });
    walk(book.navigation?.toc || []);
    for (let i = sec; i >= 0; i--) {
      const href = book.spine.get(i)?.href;
      const hit = toc.find((t) => t.href.split('#')[0].endsWith(href) || href?.endsWith(t.href.split('#')[0]));
      if (hit) return hit.label.trim();
    }
    return '';
  }

  // ----- jumping (slider, contents, back) -----
  let backCfi = null, backPage = null;
  async function jump(fn) {
    if (!backCfi) { backCfi = lastCfi; backPage = curPage(); }
    anchorCfi = null;
    clearGhost(root);
    await (turning = turning.then(fn));
    pagesCb();
  }
  function goToPage(n) {
    if (!counts) return Promise.resolve();
    const { sec, page } = locate(counts, n);
    return jump(async () => {
      await rendition.display(book.spine.get(sec).href);
      for (let i = 1; i < page; i++) await rendition.next();
    });
  }
  const goToHref = (href) => jump(() => rendition.display(href));
  async function goBack() {
    if (!backCfi) return;
    const cfi = backCfi;
    backCfi = backPage = null;
    await displayAt(cfi);
    pagesCb();
  }
  const pageInfo = () => ({
    page: curPage(), total: counts ? total(counts) : null, backPage: backCfi ? backPage : null,
    chapterAt: (n) => (counts ? chapterTitle(locate(counts, n).sec) : ''),
    toc: book.navigation?.toc || [],
  });

  async function applySettings(s) {
    settings = s;
    if (!s.ghosting) clearGhost(root);
    applyMargins(s);
    const keep = lastCfi;
    for (const c of rendition.getContents()) {
      const st = c.document.getElementById('paper-reader-style');
      if (st) st.textContent = css();
    }
    rendition.resize();
    if (keep) await displayAt(keep);
    ensurePages().catch((e) => console.warn('pages', e));
  }

  function close() {
    if (closed) return;
    closed = true;
    measureRun++;
    flushSave();
    ac.abort();
    clearGhost(root);
    try { rendition.destroy(); book.destroy(); } catch { /* ignore */ }
  }

  return {
    next, prev, applySettings, close, rendition, book,
    get settings() { return settings; },
    onMenu: (cb) => { menuCb = cb; },
    onTurn: (cb) => { turnCb = cb; },
    onPages: (cb) => { pagesCb = cb; },
    goToPage, goToHref, goBack, pageInfo,
    onLongPress: (cb) => { longPressCb = cb; },
    onTapGuard: (cb) => { tapGuard = cb; },
  };
}
