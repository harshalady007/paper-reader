import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zoneFor, swipeAction } from '../../js/zones.js';
test('zones', () => {
  assert.equal(zoneFor(50, 400, 390, 844), 'prev');
  assert.equal(zoneFor(195, 422, 390, 844), 'menu');
  assert.equal(zoneFor(195, 50, 390, 844), 'next');
  assert.equal(zoneFor(350, 422, 390, 844), 'next');
});
test('swipes', () => {
  assert.equal(swipeAction(-60, 5), 'next');
  assert.equal(swipeAction(60, 5), 'prev');
  assert.equal(swipeAction(20, 0), null);
  assert.equal(swipeAction(50, 80), null);
});
