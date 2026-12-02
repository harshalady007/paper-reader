// Counts real screen pages per chapter by laying the book out in a hidden
// viewer of the same size and styles as the visible one.
export async function measurePages(buf, viewer, css, extraCss, isCancelled) {
  const box = document.createElement('div');
  const vs = getComputedStyle(viewer);
  const r = viewer.getBoundingClientRect();
  Object.assign(box.style, {
    position: 'fixed', left: '-10000px', top: '0', visibility: 'hidden', pointerEvents: 'none',
    width: `${r.width}px`, height: `${r.height}px`, boxSizing: 'border-box',
    paddingLeft: vs.paddingLeft, paddingRight: vs.paddingRight,
  });
  document.body.append(box);
  const book = window.ePub(buf);
  try {
    await book.opened;
    const rendition = book.renderTo(box, { flow: 'paginated', spread: 'none', width: '100%', height: '100%', allowScriptedContent: false });
    rendition.hooks.content.register((contents) => {
      const doc = contents.document;
      if (!doc.documentElement.lang) doc.documentElement.lang = book.packaging?.metadata?.language || 'en';
      const st = doc.createElement('style');
      st.textContent = extraCss + '\n' + css;
      doc.head.append(st);
    });
    const counts = [];
    for (let i = 0; i < book.spine.length; i++) {
      if (isCancelled()) return null;
      const item = book.spine.get(i);
      await rendition.display(item.href);
      const doc = rendition.getContents()[0]?.document;
      if (doc?.fonts) await doc.fonts.ready;
      await new Promise((res) => setTimeout(res, 30));
      const loc = rendition.currentLocation();
      counts.push(Math.max(loc?.start?.displayed?.total || 1, 1));
    }
    return counts;
  } finally {
    try { book.destroy(); } catch { /* ignore */ }
    box.remove();
  }
}
