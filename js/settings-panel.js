import { normalize, saveSettings } from './settings.js';

const $ = (s) => document.querySelector(s);
const OPTIONS = {
  'font-segs': ['font', [['literata', 'Literata', '"Literata",serif'], ['sourceserif', 'Source', '"Source Serif 4",serif'], ['inter', 'Sans', '"Inter",sans-serif']]],
  'lh-segs': ['lineHeight', [[1.3, 'Tight'], [1.5, 'Normal'], [1.8, 'Loose']]],
  'margin-segs': ['margin', [['narrow', 'Narrow'], ['medium', 'Medium'], ['wide', 'Wide']]],
  'theme-segs': ['theme', [['eink', 'E-ink'], ['paper', 'Paper'], ['night', 'Night'], ['sepia', 'Sepia']]],
};

/** Apply the theme to the app chrome (library, header/footer, sheets). */
export function applyChromeTheme(s) {
  document.documentElement.dataset.theme = s.theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = { eink: '#DAD9D4', paper: '#F4F1EA', night: '#2B2722', sepia: '#EBDDC3' }[s.theme];
}

let current, onChangeCb = () => {};

function render() {
  $('#size-val').textContent = `${current.size}%`;
  $('#size-dec').disabled = current.size <= 80;
  $('#size-inc').disabled = current.size >= 200;
  for (const [id, [key]] of Object.entries(OPTIONS)) {
    for (const b of document.getElementById(id).children) b.classList.toggle('on', String(current[key]) === b.dataset.v);
  }
  $('#justify').checked = current.justify;
  $('#eink').checked = current.einkFlash;
  $('#ghosting').checked = current.ghosting;
}

function update(patch) {
  current = normalize({ ...current, ...patch });
  saveSettings(current);
  applyChromeTheme(current);
  render();
  onChangeCb(current);
}

/** Build the settings sheet once. */
export function initSettingsPanel(initial) {
  current = initial;
  for (const [id, [key, opts]] of Object.entries(OPTIONS)) {
    const box = document.getElementById(id);
    box.replaceChildren(...opts.map(([v, label, font]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'seg'; b.dataset.v = String(v); b.textContent = label;
      if (font) b.style.fontFamily = font;
      b.addEventListener('click', () => update({ [key]: v }));
      return b;
    }));
  }
  $('#size-dec').addEventListener('click', () => update({ size: current.size - 10 }));
  $('#size-inc').addEventListener('click', () => update({ size: current.size + 10 }));
  $('#justify').addEventListener('change', (e) => update({ justify: e.target.checked }));
  $('#eink').addEventListener('change', (e) => update({ einkFlash: e.target.checked }));
  $('#ghosting').addEventListener('change', (e) => update({ ghosting: e.target.checked }));
  $('#settings-toggle').addEventListener('click', () => setExpanded($('#settings-body').hidden));
  applyChromeTheme(current);
  render();
}

function setExpanded(open) {
  $('#settings-body').hidden = !open;
  $('#settings-toggle').setAttribute('aria-expanded', String(open));
}

/** Show the sheet; onChange receives normalized settings on every change. */
export function openSettings(cur, onChange) {
  current = cur;
  onChangeCb = onChange;
  render();
  setExpanded(false);
  $('#menu').hidden = false;
  return { close: () => { $('#menu').hidden = true; } };
}
