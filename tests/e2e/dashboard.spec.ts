import { test, expect } from '@playwright/test';

test('dashboard renders AI consensus map MVP elements', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'GenLayer Consensus Watch' })).toBeVisible();
  await expect(page.getByText('Real-time AI consensus visibility')).toBeVisible();
  await expect(page.getByRole('button', { name: /connect wallet/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Consensus Map' })).toBeVisible();
  await expect(page.getByText('Network health')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Live executions' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Hot contracts' })).toBeVisible();

  const emptyOrb = page.locator('[data-testid="empty-map-orb"]');
  const executionNode = page.getByText('Execution', { exact: true });
  await expect(emptyOrb.or(executionNode).first()).toBeVisible();

  if (await executionNode.isVisible()) {
    await expect(page.getByText(/agreement/i).first()).toBeVisible();
    return;
  }

  await expect(emptyOrb).toBeVisible();
  const box = await emptyOrb.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeGreaterThanOrEqual(70);
  expect(box!.height).toBeGreaterThanOrEqual(70);
});
