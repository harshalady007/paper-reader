// Book-wide page numbers from per-chapter page counts.
export const total = (counts) => counts.reduce((a, b) => a + b, 0);

/** 1-based book page for (chapter index, 1-based page within chapter). */
export function globalPage(counts, sec, page) {
  let n = 0;
  for (let i = 0; i < sec; i++) n += counts[i] || 0;
  return n + Math.min(Math.max(page, 1), Math.max(counts[sec] || 1, 1));
}

/** Inverse of globalPage, clamped to the book. */
export function locate(counts, n) {
  const t = total(counts);
  let left = Math.min(Math.max(Math.round(n), 1), Math.max(t, 1));
  for (let i = 0; i < counts.length; i++) {
    if (left <= counts[i]) return { sec: i, page: left };
    left -= counts[i];
  }
  return { sec: Math.max(counts.length - 1, 0), page: Math.max(counts[counts.length - 1] || 1, 1) };
}

/** Pages depend on these settings and the screen size; theme etc. don't matter. */
export function layoutKey(s, w, h) {
  return [s.font, s.size, s.lineHeight, s.margin, s.justify, Math.round(w), Math.round(h)].join('|');
}
