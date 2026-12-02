import { test, expect } from '@playwright/test';
import { fresh } from './helpers.mjs';
test('app boots to library without errors', async ({ page }) => {
  const errors = await fresh(page);
  await expect(page.locator('#library')).toBeVisible();
  expect(errors).toEqual([]);
});
