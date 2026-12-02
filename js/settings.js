export const DEFAULTS = Object.freeze({ font: 'literata', size: 110, lineHeight: 1.5, margin: 'medium', justify: true, theme: 'eink', einkFlash: false, ghosting: false });
export const FONTS = ['literata', 'sourceserif', 'inter'];
export const THEME_NAMES = ['eink', 'paper', 'night', 'sepia'];
export const MARGIN_NAMES = ['narrow', 'medium', 'wide'];
const KEY = 'paper-reader:settings';

const clamp = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const pick = (v, list, d) => (list.includes(v) ? v : d);

export function normalize(p = {}) {
  return {
    font: pick(p.font, FONTS, DEFAULTS.font),
    size: Math.round(clamp(p.size, 80, 200, DEFAULTS.size) / 10) * 10,
    lineHeight: Math.round(clamp(p.lineHeight, 1.2, 2.0, DEFAULTS.lineHeight) * 10) / 10,
    margin: pick(p.margin, MARGIN_NAMES, DEFAULTS.margin),
    justify: typeof p.justify === 'boolean' ? p.justify : DEFAULTS.justify,
    theme: pick(p.theme, THEME_NAMES, DEFAULTS.theme),
    einkFlash: typeof p.einkFlash === 'boolean' ? p.einkFlash : DEFAULTS.einkFlash,
    ghosting: typeof p.ghosting === 'boolean' ? p.ghosting : DEFAULTS.ghosting,
  };
}

export function loadSettings(storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(KEY);
    return normalize(raw ? JSON.parse(raw) : {});
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s, storage = globalThis.localStorage) {
  try { storage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
}
