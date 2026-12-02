import { test, expect } from '@playwright/test';
import { fresh, addBook, frame, footerPage, openSettingsSheet } from './helpers.mjs';

async function openBook(page) {
  await fresh(page);
  await addBook(page, 'basic.epub');
  await page.locator('.card').first().click();
  await frame(page).locator('body').waitFor();
  await footerPage(page);
}
const next = (page) => page.mouse.click(350, 422);
async function watchFlash(page) {
  await page.evaluate(() => {
    window.__flashes = 0;
    new MutationObserver(() => { if (!document.querySelector('#flash').hidden) window.__flashes++; })
      .observe(document.querySelector('#flash'), { attributes: true, attributeFilter: ['hidden'] });
  });
}

test('matte grain covers the screen in e-ink only', async ({ page }) => {
  await openBook(page);
  await expect(page.locator('#grain')).toBeVisible();
  expect(await page.locator('#grain').evaluate((g) => getComputedStyle(g).pointerEvents)).toBe('none');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(218, 217, 212)');
  await openSettingsSheet(page);
  await page.click('#theme-segs [data-v="paper"]');
  await expect(page.locator('#grain')).toBeHidden();
});
test('pictures use the 16-level filter', async ({ page }) => {
  await openBook(page);
  expect(await frame(page).locator('#pr-16').count()).toBe(1);
});
test('ghosting: faint previous page, cleared by a refresh every 6 turns', async ({ page }) => {
  await openBook(page);
  await openSettingsSheet(page);
  await page.check('#ghosting');
  await page.click('#menu-close');
  await watchFlash(page);
  await next(page);
  await expect(page.locator('#ghost')).toBeVisible();
  expect(await page.locator('#ghost').innerText()).toContain('Lantern light fell');
  const op = parseFloat(await page.locator('#ghost').evaluate((g) => getComputedStyle(g).opacity));
  expect(op).toBeGreaterThan(0);
  expect(op).toBeLessThan(0.15);
  for (let i = 0; i < 4; i++) { await next(page); await page.waitForTimeout(120); }
  expect(await page.evaluate(() => window.__flashes)).toBe(0);
  await next(page); // 6th turn
  await expect.poll(() => page.evaluate(() => window.__flashes)).toBe(1);
  await expect(page.locator('#ghost')).toBeHidden();
});
test('ghosting off: no ghost, no flash', async ({ page }) => {
  await openBook(page);
  await watchFlash(page);
  for (let i = 0; i < 6; i++) { await next(page); await page.waitForTimeout(120); }
  await expect(page.locator('#ghost')).toBeHidden();
  expect(await page.evaluate(() => window.__flashes)).toBe(0);
});
