import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { candidates, lookup, setExceptions } from '../../js/dict.js';

const fetchShard = async (name) => JSON.parse(await readFile(new URL(`../../dict/${name}.json`, import.meta.url)));
setExceptions(await fetchShard('exc'));

test('candidates: inflections', () => {
  assert.ok(candidates('Running').includes('run'));
  assert.ok(candidates('cities').includes('city'));
  assert.ok(candidates('boxes').includes('box'));
  assert.ok(candidates('hoped').includes('hope'));
  assert.ok(candidates('taller').includes('tall'));
});
test('candidates: irregulars via exceptions', () => {
  assert.ok(candidates('ran').includes('run'));
  assert.ok(candidates('children').includes('child'));
});
test('candidates: punctuation and possessives', () => {
  assert.equal(candidates('“Hello,”')[0], 'hello');
  assert.equal(candidates("keeper’s")[0], 'keeper');
  assert.equal(candidates('')[0], undefined);
});
test('candidates: order kept, no duplicates', () => {
  const c = candidates('runs');
  assert.equal(c[0], 'runs');
  assert.equal(new Set(c).size, c.length);
});
test('lookup finds base form', async () => {
  const r = await lookup('running', fetchShard);
  assert.equal(r.word, 'running');
  assert.equal(r.base.word, 'run');
  assert.ok(r.base.senses.some(([p]) => p === 'v'));
  const ran = await lookup('ran', fetchShard);
  assert.equal(ran.word, 'run');
  assert.equal(ran.base, undefined);
  assert.equal((await lookup('Lantern.', fetchShard)).word, 'lantern');
});
test('lookup returns null for nonsense', async () => {
  assert.equal(await lookup('qwzx', fetchShard), null);
  assert.equal(await lookup('', fetchShard), null);
});
