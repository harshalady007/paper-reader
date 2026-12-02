import { test, expect } from '@playwright/test';
import { fresh, addBook, frame, footerPage } from './helpers.mjs';

async function openBook(page) {
  await fresh(page);
  await addBook(page, 'basic.epub');
  await page.locator('.card').first().click();
  await frame(page).locator('body').waitFor();
  await footerPage(page);
  await page.waitForTimeout(300);
}
// Viewport centre of a word in the book's first paragraph.
async function wordPoint(page, word) {
  const inner = await frame(page).locator('p').first().evaluate((p, w) => {
    const t = p.firstChild; const i = t.data.indexOf(w);
    const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + w.length);
    const b = r.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  }, word);
  const f = await page.locator('#viewer iframe').boundingBox();
  return { x: f.x + inner.x, y: f.y + inner.y };
}
async function longPress(page, { x, y }) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await page.waitForTimeout(700);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('press and hold a word shows its definition without turning the page', async ({ page }) => {
  await openBook(page);
  const before = await footerPage(page);
  await longPress(page, await wordPoint(page, 'Lantern'));
  const card = page.locator('#dict-card');
  await expect(card).toBeVisible();
  await expect(card.locator('.w')).toHaveText('lantern');
  await expect(card).toContainText('light in a transparent protective case');
  await page.waitForTimeout(300);
  expect(await footerPage(page)).toBe(before);
  await expect(page.locator('#menu')).toBeHidden();
  await page.mouse.click(350, 300);
  await expect(card).toBeHidden();
  expect(await footerPage(page)).toBe(before);
});
test('unknown word shows a gentle message', async ({ page }) => {
  await openBook(page);
  await longPress(page, await wordPoint(page, 'zorblax'));
  await expect(page.locator('#dict-card')).toContainText('No definition found for “zorblax”.');
});
