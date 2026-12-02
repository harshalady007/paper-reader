import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globalPage, locate, total, layoutKey } from '../../js/pages.js';

const counts = [3, 5, 1, 4]; // pages per chapter
test('total', () => { assert.equal(total(counts), 13); assert.equal(total([]), 0); });
test('globalPage', () => {
  assert.equal(globalPage(counts, 0, 1), 1);
  assert.equal(globalPage(counts, 1, 1), 4);
  assert.equal(globalPage(counts, 3, 4), 13);
  assert.equal(globalPage(counts, 1, 9), 8); // clamps within chapter
});
test('locate is the inverse and clamps', () => {
  for (let n = 1; n <= 13; n++) {
    const { sec, page } = locate(counts, n);
    assert.equal(globalPage(counts, sec, page), n);
  }
  assert.deepEqual(locate(counts, 0), { sec: 0, page: 1 });
  assert.deepEqual(locate(counts, 99), { sec: 3, page: 4 });
  assert.deepEqual(locate([0, 2], 1), { sec: 1, page: 1 }); // skips empty chapters
});
test('layoutKey changes with layout-affecting settings only', () => {
  const s = { font: 'literata', size: 110, lineHeight: 1.5, margin: 'medium', justify: true, theme: 'eink' };
  const k = layoutKey(s, 390, 844);
  assert.equal(layoutKey({ ...s, theme: 'night' }, 390, 844), k);
  assert.notEqual(layoutKey({ ...s, size: 120 }, 390, 844), k);
  assert.notEqual(layoutKey(s, 400, 844), k);
});
