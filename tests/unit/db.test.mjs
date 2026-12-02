import 'fake-indexeddb/auto';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as db from '../../js/db.js';

const buf = (s) => new TextEncoder().encode(s).buffer;
const book = (id, extra = {}) => ({ id, title: 'T' + id, author: 'A', cover: null, file: buf('data' + id), addedAt: 1000, ...extra });

beforeEach(async () => { for (const b of await db.listBooks()) await db.deleteBook(b.id); });

test('put/list round trip without file field', async () => {
  await db.putBook(book('a'));
  const list = await db.listBooks();
  assert.equal(list.length, 1);
  assert.equal(list[0].title, 'Ta');
  assert.equal('file' in list[0], false);
  assert.equal(new TextDecoder().decode(await db.getBookFile('a')), 'dataa');
});
test('same id twice → one entry', async () => {
  await db.putBook(book('a'));
  await db.putBook(book('a'));
  assert.equal((await db.listBooks()).length, 1);
});
test('positions and progress', async () => {
  await db.putBook(book('a'));
  await db.savePosition('a', 'epubcfi(/6/4!/4/2)', 0.25);
  const m = await db.getMeta('a');
  assert.equal(m.cfi, 'epubcfi(/6/4!/4/2)');
  assert.equal(m.progress, 0.25);
  assert.ok(m.lastOpenedAt > 0);
  assert.equal((await db.listBooks())[0].progress, 0.25);
});
test('order by lastOpenedAt then addedAt, newest first', async () => {
  await db.putBook(book('old', { addedAt: 1 }));
  await db.putBook(book('new', { addedAt: 2 }));
  assert.deepEqual((await db.listBooks()).map((b) => b.id), ['new', 'old']);
  await db.savePosition('old', 'x', 0.1);
  assert.deepEqual((await db.listBooks()).map((b) => b.id), ['old', 'new']);
});
test('delete removes book and meta', async () => {
  await db.putBook(book('a'));
  await db.savePosition('a', 'x', 0.5);
  await db.saveLocations('a', '[]');
  await db.deleteBook('a');
  assert.equal(await db.getBookFile('a'), null);
  assert.deepEqual(await db.getMeta('a'), {});
});
test('locations stored', async () => {
  await db.putBook(book('a'));
  await db.saveLocations('a', '["c1"]');
  assert.equal((await db.getMeta('a')).locations, '["c1"]');
});
test('bookId is content hash', async () => {
  assert.equal(await db.bookId(buf('x')), await db.bookId(buf('x')));
  assert.notEqual(await db.bookId(buf('x')), await db.bookId(buf('y')));
  assert.match(await db.bookId(buf('x')), /^[0-9a-f]{64}$/);
});
