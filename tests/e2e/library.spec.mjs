import { test, expect } from '@playwright/test';
import { fresh, addBook } from './helpers.mjs';

const ERR = "This book can't be opened. It may be DRM-protected or damaged.";

test('empty state on fresh profile', async ({ page }) => {
  await fresh(page);
  await expect(page.locator('#empty')).toHaveText('Your library is empty. Tap + Add book to open an EPUB.');
});
test('add book shows card; adding again does not duplicate', async ({ page }) => {
  await fresh(page);
  await addBook(page, 'basic.epub');
  await expect(page.locator('.card')).toHaveCount(1);
  await expect(page.locator('.card .t')).toHaveText('The Lantern Keeper');
  await expect(page.locator('.card img.cover')).toHaveCount(1);
  await addBook(page, 'basic.epub');
  await page.waitForTimeout(800);
  await expect(page.locator('.card')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('.card')).toHaveCount(1);
  await expect(page.locator('#empty')).toBeHidden();
});
test('no cover shows typographic placeholder', async ({ page }) => {
  await fresh(page);
  await addBook(page, 'nocover.epub');
  await expect(page.locator('.cover-placeholder')).toContainText('A Book Without Cover');
});
test('corrupt file shows message and stores nothing', async ({ page }) => {
  await fresh(page);
  await addBook(page, 'corrupt.epub');
  await expect(page.locator('#toast')).toHaveText(ERR);
  await expect(page.locator('.card')).toHaveCount(0);
});
test('long-press then confirm removes the book', async ({ page }) => {
  await fresh(page);
  await addBook(page, 'basic.epub');
  const card = page.locator('.card').first();
  await expect(card).toBeVisible();
  const box = await card.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await card.dispatchEvent('pointerdown', { clientX: x, clientY: y, pointerType: 'touch', isPrimary: true });
  await page.waitForTimeout(800);
  await card.dispatchEvent('pointerup', { clientX: x, clientY: y, pointerType: 'touch', isPrimary: true });
  await expect(page.locator('#confirm')).toBeVisible();
  await page.click('#confirm-yes');
  await expect(page.locator('.card')).toHaveCount(0);
  await expect(page.locator('#empty')).toBeVisible();
});
test('tapping a card opens the reader route', async ({ page }) => {
  await fresh(page);
  await addBook(page, 'basic.epub');
  await page.locator('.card').first().click();
  await expect(page).toHaveURL(/#\/read\/[0-9a-f]{64}$/);
});
