import { scopeCss } from './themes.js';

/**
 * E-ink ghosting: a faint, slightly blurred after-image of the previous page.
 * Re-lays the previous page's text in an overlay with the same styles and padding.
 */
export function showGhost(root, viewer, fragment, bookCss, iframeBody) {
  let g = root.querySelector('#ghost');
  if (!g) {
    g = document.createElement('div');
    g.id = 'ghost';
    g.setAttribute('aria-hidden', 'true');
    root.append(g);
    const st = document.createElement('style');
    st.id = 'ghost-style';
    document.head.append(st);
  }
  document.getElementById('ghost-style').textContent = scopeCss(bookCss, '#ghost .ghost-page');
  const vr = viewer.getBoundingClientRect();
  const vs = getComputedStyle(viewer);
  const bs = iframeBody ? iframeBody.ownerDocument.defaultView.getComputedStyle(iframeBody) : null;
  Object.assign(g.style, {
    left: `${vr.left + parseFloat(vs.paddingLeft)}px`,
    top: `${vr.top}px`,
    width: `${vr.width - parseFloat(vs.paddingLeft) - parseFloat(vs.paddingRight)}px`,
    height: `${vr.height}px`,
  });
  const page = document.createElement('div');
  page.className = 'ghost-page';
  if (bs) page.style.padding = `${bs.paddingTop} ${bs.paddingRight} ${bs.paddingBottom} ${bs.paddingLeft}`;
  page.append(fragment);
  g.replaceChildren(page);
  g.hidden = false;
}

export function clearGhost(root) {
  const g = root.querySelector('#ghost');
  if (g) { g.hidden = true; g.replaceChildren(); }
}
