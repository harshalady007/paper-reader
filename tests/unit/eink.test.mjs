import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, bookRules, scopeCss } from '../../js/themes.js';
import { DEFAULTS, normalize } from '../../js/settings.js';

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

test('eink is the default theme with ghosting off', () => {
  assert.equal(DEFAULTS.theme, 'eink');
  assert.equal(DEFAULTS.ghosting, false);
  assert.equal(normalize({ ghosting: true }).ghosting, true);
  assert.equal(normalize({ theme: 'paper' }).theme, 'paper');
});
test('eink colours and Kindle-like contrast', () => {
  assert.deepEqual(THEMES.eink, { bg: '#DAD9D4', ink: '#262626' });
  const c = contrast(THEMES.eink.bg, THEMES.eink.ink);
  assert.ok(c >= 10 && c <= 16, `contrast ${c}`);
});
test('eink rules: heavier text, 16-level images', () => {
  const r = bookRules(normalize({ theme: 'eink' }));
  assert.equal(r.body.background, '#DAD9D4 !important');
  assert.match(r.body['-webkit-text-stroke'], /^0\.25px/);
  assert.match(r.img.filter, /url\(#pr-16\)/);
  const p = bookRules(normalize({ theme: 'paper' }));
  assert.equal(p.body['-webkit-text-stroke'], undefined);
  assert.match(p.img.filter, /grayscale/);
});
test('scopeCss prefixes selectors and maps html/body to the scope', () => {
  assert.equal(scopeCss('body{a:b}\np, h1{c:d}\nhtml{e:f}', '#g'), '#g{a:b}\n#g p, #g h1{c:d}\n#g{e:f}');
  assert.equal(scopeCss('body *:not(img){x:y}', '#g'), '#g *:not(img){x:y}');
});
