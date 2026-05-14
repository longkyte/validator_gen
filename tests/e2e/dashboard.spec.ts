import { test, expect } from '@playwright/test';

test('dashboard renders AI consensus map MVP elements', async ({ page }) => {
  await page.route('/api/registry', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      json: {
        status: 'ready',
        registry: {
          address: '0x1111111111111111111111111111111111111111',
          owner: '0x2222222222222222222222222222222222222222',
          projectName: 'Test registry',
          dashboardUrl: 'https://example.test',
          watchedContracts: [],
        },
      },
    });
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'GenLayer Consensus Watch' })).toBeVisible();
  await expect(page.getByText('Real-time AI consensus visibility')).toBeVisible();
  await expect(page.getByRole('button', { name: /connect wallet/i })).toBeVisible();
  await expect(page.getByText('Contract Control Center')).toBeVisible();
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

test('announces transaction tracking validation errors to assistive tech', async ({ page }) => {
  await page.route('/api/registry', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      json: {
        status: 'ready',
        registry: {
          address: '0x1111111111111111111111111111111111111111',
          owner: '0x2222222222222222222222222222222222222222',
          projectName: 'Test registry',
          dashboardUrl: 'https://example.test',
          watchedContracts: [],
        },
      },
    });
  });

  await page.goto('/');
  await page.getByLabel('Operator secret').fill('operator-secret');
  await page.getByRole('button', { name: 'Track transaction' }).click();

  const alert = page.getByText('Enter a valid 0x-prefixed 32-byte transaction hash.');
  await expect(alert).toBeVisible();
  await expect(alert).toHaveAttribute('role', 'alert');
  await expect(alert).toHaveAttribute('aria-live', 'assertive');
});

test('announces successful transaction tracking to assistive tech', async ({ page }) => {
  await page.route('/api/registry', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      json: {
        status: 'ready',
        registry: {
          address: '0x1111111111111111111111111111111111111111',
          owner: '0x2222222222222222222222222222222222222222',
          projectName: 'Test registry',
          dashboardUrl: 'https://example.test',
          watchedContracts: [],
        },
      },
    });
  });
  await page.route('/api/watch-targets/executions', async (route) => {
    expect(route.request().headers()['x-genlayer-index-secret']).toBe('operator-secret');
    await route.fulfill({
      contentType: 'application/json',
      json: { status: 'indexed', execution: {}, votes: [] },
    });
  });

  await page.goto('/');
  await page.getByLabel('Operator secret').fill('operator-secret');
  await page.getByLabel('Transaction hash').fill(`0x${'1'.repeat(64)}`);
  await page.getByRole('button', { name: 'Track transaction' }).click();

  const status = page.getByText('Transaction indexed and dashboard refresh requested.');
  await expect(status).toBeVisible();
  await expect(status).toHaveAttribute('role', 'status');
  await expect(status).toHaveAttribute('aria-live', 'polite');
});

test('announces watched contract validation errors to assistive tech', async ({ page }) => {
  await page.route('/api/registry', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      json: {
        status: 'ready',
        registry: {
          address: '0x1111111111111111111111111111111111111111',
          owner: '0x2222222222222222222222222222222222222222',
          projectName: 'Test registry',
          dashboardUrl: 'https://example.test',
          watchedContracts: [],
        },
      },
    });
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Add watched contract' }).click();

  const alert = page.getByText('Enter a valid 0x-prefixed 20-byte contract address.');
  await expect(alert).toBeVisible();
  await expect(alert).toHaveAttribute('role', 'alert');
  await expect(alert).toHaveAttribute('aria-live', 'assertive');
});

test('requires connecting the owner wallet before adding a watched contract', async ({ page }) => {
  await page.route('/api/registry', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      json: {
        status: 'ready',
        registry: {
          address: '0x1111111111111111111111111111111111111111',
          owner: '0x2222222222222222222222222222222222222222',
          projectName: 'Test registry',
          dashboardUrl: 'https://example.test',
          watchedContracts: [],
        },
      },
    });
  });

  await page.goto('/');
  await page.getByLabel('Contract address').fill('0x3333333333333333333333333333333333333333');
  await page.getByRole('button', { name: 'Add watched contract' }).click();

  await expect(page.getByText('Connect the owner wallet before adding a watched contract.')).toBeVisible();
});
