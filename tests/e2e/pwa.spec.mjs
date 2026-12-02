import { test, expect } from '@playwright/test';
import { fresh, addBook, frame, footerPage } from './helpers.mjs';

test('manifest is linked and valid', async ({ page, request }) => {
  await fresh(page);
  const href = await page.getAttribute('link[rel=manifest]', 'href');
  const m = await (await request.get(href)).json();
  expect(m.name).toBe('Paper Reader');
  expect(m.display).toBe('standalone');
  expect(m.start_url).toBe('./');
  expect(m.icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  for (const i of m.icons) expect((await request.get(i.src)).status()).toBe(200);
});
test('works offline after first visit, book opens at saved page', async ({ page, context }) => {
  await fresh(page);
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === 'activated');
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await addBook(page, 'basic.epub');
  await page.locator('.card').first().click();
  await frame(page).locator('body').waitFor();
  await footerPage(page);
  await page.mouse.click(350, 422);
  await page.mouse.click(350, 422);
  await expect.poll(() => footerPage(page)).toBe(3);
  await page.waitForTimeout(800);
  await page.goto('./#/');
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.card')).toHaveCount(1);
  await page.locator('.card').first().click();
  await frame(page).locator('body').waitFor();
  await expect.poll(() => footerPage(page)).toBe(3);
  // dictionary works offline too (shards precached)
  const ok = await page.evaluate(async () => (await import('./js/dict.js')).lookup('lantern').then((r) => r?.word));
  expect(ok).toBe('lantern');
  await context.setOffline(false);
});
