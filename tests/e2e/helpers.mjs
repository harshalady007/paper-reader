import path from 'node:path';
export const fx = (n) => path.resolve('tests/fixtures/out', n);
export async function fresh(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('./');
  await page.waitForSelector('#library:not([hidden])');
  return errors;
}
export async function addBook(page, name) {
  const n = await page.locator('.card').count();
  await page.setInputFiles('#file-input', fx(name));
  return n;
}
export const frame = (page) => page.frameLocator('#viewer iframe');
export async function footerPage(page) {
  await page.waitForFunction(() => /^\d+ ·/.test(document.querySelector('#footer').textContent));
  return parseInt(await page.textContent('#footer'), 10);
}
