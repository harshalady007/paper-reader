import { test, expect } from '@playwright/test';
import { fresh, addBook, frame, footerPage, footerTotal, openSettingsSheet } from './helpers.mjs';

async function openBook(page) {
  await fresh(page);
  await addBook(page, 'basic.epub');
  await page.locator('.card').first().click();
  await frame(page).locator('body').waitFor();
  return footerTotal(page);
}
const openMenu = (page) => page.mouse.click(195, 422);
const chapterOf = (page) => frame(page).locator('h1').first().textContent();

test('footer shows book-wide pages and % ', async ({ page }) => {
  const T = await openBook(page);
  expect(T).toBeGreaterThan(10);
  await expect(page.locator('#footer')).toContainText(`Page 1 of ${T}`);
  await expect(page.locator('#footer')).toContainText('%');
  await page.mouse.click(350, 422);
  await expect.poll(() => footerPage(page)).toBe(2);
});
test('pages continue across chapters (no reset to 1)', async ({ page }) => {
  await openBook(page);
  let last = 1;
  for (let i = 0; i < 12; i++) {
    await page.mouse.click(350, 422);
    await expect.poll(() => footerPage(page)).toBe(last + 1);
    last++;
  }
});
test('slider jumps to a page, shows chapter, Back returns', async ({ page }) => {
  const T = await openBook(page);
  await page.mouse.click(350, 422);
  await expect.poll(() => footerPage(page)).toBe(2);
  await openMenu(page);
  const slider = page.locator('#nav-slider');
  await expect(slider).toHaveAttribute('max', String(T));
  await expect(slider).toHaveValue('2');
  await slider.fill(String(T - 1));
  await expect(page.locator('#nav-page')).toHaveText(`Page ${T - 1} of ${T}`);
  await expect(page.locator('#nav-chap')).toHaveText('Chapter 3');
  await expect.poll(() => footerPage(page)).toBe(T - 1);
  await expect(page.locator('#nav-back')).toHaveText('‹ Back to page 2');
  await page.click('#nav-back');
  await expect.poll(() => footerPage(page)).toBe(2);
  await expect(page.locator('#nav-back')).toBeHidden();
  await slider.fill('1');
  await expect.poll(() => footerPage(page)).toBe(1);
});
test('contents jumps to a chapter', async ({ page }) => {
  await openBook(page);
  await openMenu(page);
  await page.click('#toc-open');
  await page.locator('#toc li button', { hasText: 'Chapter 2' }).click();
  await expect(page.locator('#toc')).toBeHidden();
  await expect.poll(() => chapterOf(page)).toBe('Chapter 2');
  const p = await footerPage(page);
  expect(p).toBeGreaterThan(2);
  await openMenu(page);
  await expect(page.locator('#nav-back')).toHaveText('‹ Back to page 1');
});
test('bigger text means more pages; place is kept', async ({ page }) => {
  const T = await openBook(page);
  for (let i = 0; i < 3; i++) { await page.mouse.click(350, 422); await page.waitForTimeout(120); }
  await openSettingsSheet(page);
  await page.click('#size-inc');
  await page.click('#size-inc');
  await page.click('#size-inc');
  await expect.poll(() => footerTotal(page), { timeout: 15000 }).toBeGreaterThan(T);
  expect(await footerPage(page)).toBeGreaterThan(1);
});
test('book-wide page survives reopening', async ({ page }) => {
  await openBook(page);
  for (let i = 0; i < 8; i++) { await page.mouse.click(350, 422); await page.waitForTimeout(120); }
  await expect.poll(() => footerPage(page)).toBe(9);
  await page.waitForTimeout(700);
  await page.reload();
  await frame(page).locator('body').waitFor();
  await expect.poll(() => footerPage(page)).toBe(9);
});
test('centre tap shows slider and all settings; settings fold away only while dragging', async ({ page }) => {
  await openBook(page);
  await openMenu(page);
  await expect(page.locator('#nav-slider')).toBeVisible();
  await expect(page.locator('#size-inc')).toBeVisible();
  await expect(page.locator('#theme-segs')).toBeVisible();
  await page.locator('#nav-slider').evaluate((el) => { el.value = '5'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect(page.locator('#settings-body')).toBeHidden();
  await page.locator('#nav-slider').evaluate((el) => el.dispatchEvent(new Event('change', { bubbles: true })));
  await expect(page.locator('#settings-body')).toBeVisible();
  await expect.poll(() => footerPage(page)).toBe(5);
});
