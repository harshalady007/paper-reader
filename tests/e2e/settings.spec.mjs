import { test, expect } from '@playwright/test';
import { fresh, addBook, frame, footerPage, openSettingsSheet } from './helpers.mjs';

async function openBook(page) {
  await fresh(page);
  await addBook(page, 'basic.epub');
  await page.locator('.card').first().click();
  await frame(page).locator('body').waitFor();
  await footerPage(page);
}
const openMenu = (page) => openSettingsSheet(page);
const pSize = (page) => frame(page).locator('p').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));

test('night theme applies to book and app, persists', async ({ page }) => {
  await openBook(page);
  await openMenu(page);
  await page.click('#theme-segs [data-v="night"]');
  await expect.poll(() => frame(page).locator('body').evaluate((b) => getComputedStyle(b).backgroundColor)).toBe('rgb(43, 39, 34)');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(43, 39, 34)');
  await page.reload();
  await frame(page).locator('body').waitFor();
  await expect.poll(() => frame(page).locator('body').evaluate((b) => getComputedStyle(b).backgroundColor)).toBe('rgb(43, 39, 34)');
});
test('A+ / A- change text size and keep the place', async ({ page }) => {
  await openBook(page);
  for (let i = 0; i < 4; i++) { await page.mouse.click(350, 422); await page.waitForTimeout(150); }
  await expect.poll(() => footerPage(page)).toBe(5);
  const before = await pSize(page);
  await openMenu(page);
  await expect(page.locator('#size-val')).toHaveText('110%');
  await page.click('#size-inc');
  await expect(page.locator('#size-val')).toHaveText('120%');
  await expect.poll(() => pSize(page)).toBeGreaterThan(before);
  await page.waitForTimeout(500);
  expect(await footerPage(page)).toBeGreaterThan(1);
  await page.click('#size-dec');
  await page.click('#size-dec');
  await expect(page.locator('#size-val')).toHaveText('100%');
  await expect.poll(() => pSize(page)).toBeLessThan(before);
});
test('size buttons stop at limits', async ({ page }) => {
  await openBook(page);
  await openMenu(page);
  for (let i = 0; i < 20 && await page.isEnabled('#size-inc'); i++) await page.click('#size-inc');
  await expect(page.locator('#size-val')).toHaveText('200%');
  await expect(page.locator('#size-inc')).toBeDisabled();
  for (let i = 0; i < 20 && await page.isEnabled('#size-dec'); i++) await page.click('#size-dec');
  await expect(page.locator('#size-val')).toHaveText('80%');
  await expect(page.locator('#size-dec')).toBeDisabled();
});
test('e-ink flash only when enabled', async ({ page }) => {
  await openBook(page);
  await page.evaluate(() => {
    window.__flashSeen = false;
    new MutationObserver(() => { if (!document.querySelector('#flash').hidden) window.__flashSeen = true; })
      .observe(document.querySelector('#flash'), { attributes: true });
  });
  await page.mouse.click(350, 422);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__flashSeen)).toBe(false);
  await openMenu(page);
  await page.check('#eink');
  await page.click('#menu-close');
  await page.mouse.click(350, 422);
  await expect.poll(() => page.evaluate(() => window.__flashSeen)).toBe(true);
  await page.waitForTimeout(300);
  await expect(page.locator('#flash')).toBeHidden();
});
