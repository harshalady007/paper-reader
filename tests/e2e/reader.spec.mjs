import { test, expect } from '@playwright/test';
import { fresh, addBook, frame, footerPage } from './helpers.mjs';

async function openFirst(page, name = 'basic.epub') {
  await fresh(page);
  await addBook(page, name);
  await page.locator('.card').first().click();
  await expect(page.locator('#reader')).toBeVisible();
  await frame(page).locator('body').waitFor();
}
const tap = (page, x, y) => page.mouse.click(x, y);

test('header shows title; taps turn pages', async ({ page }) => {
  await openFirst(page);
  await expect(page.locator('#header')).toHaveText('The Lantern Keeper');
  expect(await footerPage(page)).toBe(1);
  await tap(page, 350, 422);
  await expect.poll(() => footerPage(page)).toBe(2);
  await tap(page, 40, 422);
  await expect.poll(() => footerPage(page)).toBe(1);
});
test('keyboard arrows turn pages', async ({ page }) => {
  await openFirst(page);
  await footerPage(page);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => footerPage(page)).toBe(2);
});
test('no scrolling, paper background', async ({ page }) => {
  await openFirst(page);
  const doc = await page.evaluate(() => [document.scrollingElement.scrollHeight, innerHeight]);
  expect(doc[0]).toBeLessThanOrEqual(doc[1]);
  const bg = await frame(page).locator('body').evaluate((b) => getComputedStyle(b).backgroundColor);
  expect(bg).toBe('rgb(244, 241, 234)');
});
test('publisher white CSS is overridden', async ({ page }) => {
  await openFirst(page, 'whitecss.epub');
  const body = frame(page).locator('body');
  expect(await body.evaluate((b) => getComputedStyle(b).backgroundColor)).toBe('rgb(244, 241, 234)');
  const p = frame(page).locator('p').first();
  expect(await p.evaluate((e) => getComputedStyle(e).color)).toBe('rgb(26, 26, 26)');
  expect(await p.evaluate((e) => getComputedStyle(e).backgroundColor)).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  expect(await p.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/^"?Literata/);
});
test('position survives reload', async ({ page }) => {
  await openFirst(page);
  await footerPage(page);
  for (let i = 0; i < 4; i++) { await tap(page, 350, 422); await page.waitForTimeout(150); }
  await expect.poll(() => footerPage(page)).toBe(5);
  await page.waitForTimeout(800);
  await page.reload();
  await frame(page).locator('body').waitFor();
  await expect.poll(() => footerPage(page)).toBe(5);
});
test('centre tap opens menu; Library goes back', async ({ page }) => {
  await openFirst(page);
  await footerPage(page);
  await tap(page, 195, 422);
  await expect(page.locator('#menu')).toBeVisible();
  await page.click('#to-library');
  await expect(page.locator('#library')).toBeVisible();
  await expect(page.locator('.card .p').first()).not.toHaveText('New');
});
test('leaving right after a page turn still saves the place', async ({ page }) => {
  await openFirst(page);
  await footerPage(page);
  await tap(page, 350, 422);
  await expect.poll(() => footerPage(page)).toBe(2);
  await page.evaluate(() => { location.hash = '#/'; });
  await expect(page.locator('.card .p').first()).not.toHaveText('New', { timeout: 1000 });
  await page.locator('.card').first().click();
  await expect.poll(() => footerPage(page)).toBe(2);
});
test('book language is set on pages so hyphenation works', async ({ page }) => {
  await openFirst(page);
  expect(await frame(page).locator('html').getAttribute('lang')).toBe('en');
});
