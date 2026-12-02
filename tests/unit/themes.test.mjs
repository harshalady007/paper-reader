import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, MARGINS, bookRules } from '../../js/themes.js';
import { normalize } from '../../js/settings.js';

test('theme colours', () => {
  assert.deepEqual(THEMES.paper, { bg: '#F4F1EA', ink: '#1A1A1A' });
  assert.deepEqual(THEMES.night, { bg: '#2B2722', ink: '#CFC6B8' });
  assert.deepEqual(THEMES.sepia, { bg: '#EBDDC3', ink: '#3B2F22' });
  assert.deepEqual(MARGINS, { narrow: '4%', medium: '7%', wide: '11%' });
});
test('night body colours forced', () => {
  const r = bookRules(normalize({ theme: 'night' }));
  assert.equal(r.body.background, '#2B2722 !important');
  assert.equal(r.body.color, '#CFC6B8 !important');
});
test('publisher colours neutralised', () => {
  const r = bookRules(normalize({}));
  const star = r['body *:not(img):not(svg):not(image)'];
  assert.equal(star.color, 'inherit !important');
  assert.equal(star.background, 'transparent !important');
  assert.match(star['font-family'], /^inherit !important$/);
});
test('font family', () => {
  const r = bookRules(normalize({}));
  assert.match(r.body['font-family'], /^"Literata".*!important$/);
  assert.match(bookRules(normalize({ font: 'inter' })).body['font-family'], /^"Inter"/);
});
test('size and line height', () => {
  const r = bookRules(normalize({ size: 150, lineHeight: 1.8 }));
  assert.equal(r.body['font-size'], '150% !important');
  assert.equal(r.p['line-height'], '1.8 !important');
});
test('justify and hyphenation', () => {
  const on = bookRules(normalize({ justify: true }));
  assert.equal(on.p['text-align'], 'justify !important');
  assert.equal(on.p.hyphens, 'auto !important');
  assert.equal(bookRules(normalize({ justify: false })).p['text-align'], 'start !important');
  assert.equal(on.p['text-indent'], '1.5em');
  assert.equal(on.p.margin, '0');
});
test('headings and images', () => {
  const r = bookRules(normalize({}));
  assert.equal(r['h1, h2, h3'] ['text-align'], 'center !important');
  assert.equal(r.img['max-width'], '100% !important');
  assert.equal(r.img['max-height'], '95vh !important');
});
test('never pure white', () => {
  for (const t of ['paper', 'night', 'sepia']) {
    const s = JSON.stringify(bookRules(normalize({ theme: t }))).toLowerCase();
    assert.ok(!s.includes('#ffffff') && !/#fff\b/.test(s));
  }
});
import { rulesToCss, fontFaceCss } from '../../js/themes.js';
test('rulesToCss', () => {
  assert.equal(rulesToCss({ p: { margin: '0', color: 'red !important' } }), 'p{margin:0;color:red !important}');
});
test('fontFaceCss uses absolute URLs', () => {
  const css = fontFaceCss('https://x.github.io/paper-reader/');
  assert.match(css, /url\("https:\/\/x\.github\.io\/paper-reader\/fonts\/literata-latin-400-normal\.woff2"\)/);
  assert.equal((css.match(/@font-face/g) || []).length, 12);
});
