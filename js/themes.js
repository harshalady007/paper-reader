export const THEMES = {
  eink: { bg: '#DAD9D4', ink: '#262626' },
  paper: { bg: '#F4F1EA', ink: '#1A1A1A' },
  night: { bg: '#2B2722', ink: '#CFC6B8' },
  sepia: { bg: '#EBDDC3', ink: '#3B2F22' },
};
// Applied as padding on the reader's viewer container (not inside the book,
// where epub.js controls body padding for its column layout).
export const MARGINS = { narrow: '4%', medium: '7%', wide: '11%' };
export const FONT_STACKS = {
  literata: '"Literata", Georgia, serif',
  sourceserif: '"Source Serif 4", Georgia, serif',
  inter: '"Inter", system-ui, sans-serif',
};

const I = (v) => `${v} !important`;

/** Settings → epub.js theme rules object. */
export function bookRules(s) {
  const t = THEMES[s.theme] || THEMES.paper;
  const align = s.justify ? 'justify' : 'start';
  const eink = s.theme === 'eink';
  const rules = {
    'html': { background: I(t.bg) },
    'body': {
      background: I(t.bg),
      color: I(t.ink),
      'font-family': I(FONT_STACKS[s.font] || FONT_STACKS.literata),
      'font-size': I(`${s.size}%`),
      '-webkit-user-select': I('none'),
      'user-select': I('none'),
      '-webkit-touch-callout': I('none'),
    },
    'body *:not(img):not(svg):not(image)': {
      color: I('inherit'),
      background: I('transparent'),
      'background-color': I('transparent'),
      'font-family': I('inherit'),
      'border-color': I('currentColor'),
    },
    'p': {
      'line-height': I(s.lineHeight),
      'text-align': I(align),
      hyphens: I(s.justify ? 'auto' : 'manual'),
      '-webkit-hyphens': I(s.justify ? 'auto' : 'manual'),
      'text-indent': '1.5em',
      margin: '0',
    },
    'li, blockquote, dd, div': { 'line-height': I(s.lineHeight) },
    'h1 + p, h2 + p, h3 + p, hr + p': { 'text-indent': '0' },
    'h1, h2, h3': {
      'text-align': I('center'),
      hyphens: I('none'),
      'font-weight': '700',
      'line-height': I('1.25'),
      margin: '1.6em 0 1.2em',
    },
    'a': { 'text-decoration': I('none'), color: I('inherit') },
    'img': { 'max-width': I('100%'), 'max-height': I('95vh'), 'object-fit': I('contain'), filter: I(eink ? 'url(#pr-16)' : 'grayscale(1)') },
  };
  // E-ink at ~300 ppi renders glyphs slightly heavier and softer than a phone LCD.
  if (eink) rules.body['-webkit-text-stroke'] = I('0.25px currentColor');
  return rules;
}

/** Scope a stylesheet under a container selector (html/body map to the container). */
export function scopeCss(css, scope) {
  return css.replace(/(^|\n)([^{}\n]+)\{/g, (_, nl, sels) => nl + sels.split(',').map((sel) => {
    const t = sel.trim();
    if (t === 'html' || t === 'body') return `${scope}`;
    if (/^(html|body)\s/.test(t)) return `${scope}${t.replace(/^(html|body)/, '')}`;
    return `${scope} ${t}`;
  }).join(', ') + '{');
}

/** SVG filter: grayscale reduced to 16 levels, like an e-ink panel. */
export const SIXTEEN_LEVELS_SVG = (() => {
  const steps = Array.from({ length: 16 }, (_, i) => (i / 15).toFixed(3)).join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute"><filter id="pr-16" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="discrete" tableValues="${steps}"/><feFuncG type="discrete" tableValues="${steps}"/><feFuncB type="discrete" tableValues="${steps}"/></feComponentTransfer></filter></svg>`;
})();

/** Rules object → CSS text. */
export function rulesToCss(rules) {
  return Object.entries(rules)
    .map(([sel, props]) => `${sel}{${Object.entries(props).map(([k, v]) => `${k}:${v}`).join(';')}}`)
    .join('\n');
}

/** @font-face rules for bundled fonts, with absolute URLs (book pages live in blob iframes). */
export function fontFaceCss(base) {
  const f = (family, file, weight, style) =>
    `@font-face{font-family:"${family}";src:url("${new URL(`fonts/${file}.woff2`, base)}") format("woff2");font-weight:${weight};font-style:${style};font-display:block}`;
  const out = [];
  for (const [family, stem] of [['Literata', 'literata-latin'], ['Source Serif 4', 'source-serif-4-latin'], ['Inter', 'inter-latin']]) {
    out.push(f(family, `${stem}-400-normal`, 400, 'normal'), f(family, `${stem}-700-normal`, 700, 'normal'),
      f(family, `${stem}-400-italic`, 400, 'italic'), f(family, `${stem}-700-italic`, 700, 'italic'));
  }
  return out.join('\n');
}
