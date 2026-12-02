import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const sw = readFileSync('sw.js', 'utf8');
const assets = [...sw.matchAll(/^  '([^']+)',?$/gm)].map((m) => m[1]);

test('every app file is precached for offline use', () => {
  for (const dir of ['js', 'fonts', 'dict', 'icons', 'vendor', 'css']) {
    for (const f of readdirSync(dir)) assert.ok(assets.includes(`${dir}/${f}`), `missing ${dir}/${f} in sw.js ASSETS`);
  }
});
test('every precached file exists', () => {
  for (const a of assets) if (a !== './') assert.ok(existsSync(a), `sw.js lists missing file ${a}`);
});
