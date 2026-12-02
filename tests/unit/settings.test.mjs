import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, normalize, loadSettings, saveSettings } from '../../js/settings.js';

test('defaults', () => {
  assert.deepEqual(DEFAULTS, { font: 'literata', size: 110, lineHeight: 1.5, margin: 'medium', justify: true, theme: 'eink', einkFlash: false, ghosting: false });
});
test('clamps size and lineHeight, snaps size to 10', () => {
  assert.equal(normalize({ size: 500 }).size, 200);
  assert.equal(normalize({ size: 10 }).size, 80);
  assert.equal(normalize({ size: 113 }).size, 110);
  assert.equal(normalize({ lineHeight: 9 }).lineHeight, 2.0);
  assert.equal(normalize({ lineHeight: 0 }).lineHeight, 1.2);
});
test('unknown enums fall back', () => {
  assert.equal(normalize({ theme: 'neon' }).theme, 'eink');
  assert.equal(normalize({ font: 'comic' }).font, 'literata');
  assert.equal(normalize({ margin: 'huge' }).margin, 'medium');
  assert.equal(normalize({ theme: 'night' }).theme, 'night');
});
test('load/save round trip and corrupt JSON', () => {
  const mem = {}; const st = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  saveSettings(normalize({ size: 150 }), st);
  assert.equal(loadSettings(st).size, 150);
  assert.deepEqual(loadSettings({ getItem: () => '{bad' }), DEFAULTS);
  assert.deepEqual(loadSettings({ getItem: () => { throw new Error('blocked'); } }), DEFAULTS);
});
