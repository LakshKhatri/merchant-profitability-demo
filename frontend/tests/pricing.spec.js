import { test, expect } from '@playwright/test';

async function selectMerchant(page, name = 'Cedar Basket') {
  await page.goto('/');
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Merchant pricing simulator' })).toBeVisible();
}
const results = (page) => page.getByRole('region', { name: 'Before / after comparison' });

async function run(page, rate) {
  await page.getByLabel('Proposed fee rate (%)').fill(rate);
  await page.getByRole('button', { name: 'Simulate', exact: true }).click();
  await expect(results(page)).toBeVisible();
}

test('select merchant, inspect explicit baseline and rule-based insights, simulate hand-calculated rate', async ({ page }) => {
  await selectMerchant(page);
  await expect(page.getByPlaceholder('Search merchants')).toBeVisible();
  const detail = page.getByRole('region', { name: 'Cedar Basket' });
  await expect(detail.locator('.cost-breakdown').getByText('Fee revenue', { exact: true })).toBeVisible();
  await expect(detail.getByRole('heading', { name: 'Rule-based insights' })).toBeVisible();
  await expect(detail.getByText(/not AI predictions/)).toBeVisible();
  await expect(detail.getByText(/not a known contractual rate/)).toBeVisible();
  await run(page, '2.25');
  await expect(results(page).getByRole('row').filter({ hasText: 'Fee revenue' })).toContainText('₹28,125.00');
  await expect(results(page).getByRole('row').filter({ hasText: 'Contribution' })).toContainText('₹12,125.00');
  await expect(results(page)).toContainText('Contribution change: +₹3,125.00');
  await expect(results(page)).toContainText('Merchant behaviour is not predicted.');
  await expect(page.locator('.summary-card').nth(2)).toContainText('₹25,100.00');
});

test('reset and input changes immediately invalidate prior results', async ({ page }) => {
  await selectMerchant(page);
  await run(page, '2.25');
  await page.getByLabel('Proposed fee rate (%)').fill('1');
  await expect(results(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Simulate', exact: true }).click();
  await expect(results(page)).toContainText('Loss-making');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.getByLabel('Proposed fee rate (%)')).toHaveValue('');
  await expect(results(page)).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('invalid rates produce clear validation errors without submitting requests', async ({ page }) => {
  let requests = 0;
  page.on('request', (request) => { if (request.url().endsWith('/api/pricing/simulate')) requests++; });
  await selectMerchant(page);
  for (const rate of ['', '-1', '100.0001', '1.23456', '1e1', 'abc']) {
    await page.getByLabel('Proposed fee rate (%)').fill(rate);
    await page.getByRole('button', { name: 'Simulate', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('up to four decimal places');
    await expect(results(page)).toHaveCount(0);
  }
  expect(requests).toBe(0);
});

test('Use break-even rate applies the upward rounded rate and shows nonnegative contribution on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await selectMerchant(page, 'Amber Thread');
  await expect(page.getByText(/falls short.*550\.00/)).toBeVisible();
  await page.getByRole('button', { name: 'Use break-even rate' }).click();
  await expect(page.getByLabel('Proposed fee rate (%)')).toHaveValue('2.0809');
  await expect(results(page).getByRole('row').filter({ hasText: 'Contribution' })).toContainText('₹0.12');
  await expect(results(page)).toContainText('Profitable');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('zero GMV disables simulation with N/A references; zero revenue can be simulated at zero rate', async ({ page }) => {
  await selectMerchant(page, 'Harbor Petals');
  await expect(page.getByLabel('Proposed fee rate (%)')).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Simulate', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Use break-even rate' })).toBeDisabled();
  await expect(page.locator('.pricing-references')).toContainText('N/A');
  await expect(page.getByText(/GMV is zero/)).toBeVisible();
  await expect(page.getByText(/there is no largest cost category/)).toBeVisible();
  await page.getByRole('button', { name: 'Brightbridge Learning', exact: true }).click();
  await expect(page.getByLabel('Proposed fee rate (%)')).toBeEnabled();
  await run(page, '0');
  await expect(results(page).getByRole('row').filter({ hasText: 'Margin' })).toContainText('N/A');
  await expect(results(page)).toContainText('Loss-making');
});

test('pending simulation shows loading and a clear server error, then retry succeeds', async ({ page }) => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route('**/api/pricing/simulate', async (route) => {
    await gate;
    await route.fulfill({ status: 400, json: { error: 'Example validation error from server.' } });
  });
  await selectMerchant(page);
  await page.getByLabel('Proposed fee rate (%)').fill('2');
  await page.getByRole('button', { name: 'Simulate', exact: true }).click();
  await expect(page.getByText('Calculating pricing scenario...')).toBeVisible();
  release();
  await expect(page.getByRole('alert')).toContainText('Example validation error from server.');
  await page.unroute('**/api/pricing/simulate');
  await page.getByRole('button', { name: 'Simulate', exact: true }).click();
  await expect(results(page)).toBeVisible();
});

for (const action of ['edit input', 'switch merchant', 'reset']) {
  test(`late response cannot restore results after ${action}`, async ({ page }) => {
    let release;
    let finished;
    const gate = new Promise((resolve) => { release = resolve; });
    const completion = new Promise((resolve) => { finished = resolve; });
    await page.route('**/api/pricing/simulate', async (route) => {
      const response = await route.fetch();
      await gate;
      try { await route.fulfill({ response }); } catch { /* Browser request was aborted by invalidation. */ }
      finished();
    });
    await selectMerchant(page);
    await page.getByLabel('Proposed fee rate (%)').fill('2.25');
    await page.getByRole('button', { name: 'Simulate', exact: true }).click();
    await expect(page.getByText('Calculating pricing scenario...')).toBeVisible();
    if (action === 'edit input') await page.getByLabel('Proposed fee rate (%)').fill('1');
    if (action === 'switch merchant') await page.getByRole('button', { name: 'Amber Thread', exact: true }).click();
    if (action === 'reset') await page.getByRole('button', { name: 'Reset', exact: true }).click();
    release();
    await completion;
    await expect(results(page)).toHaveCount(0);
    await expect(page.getByText('Calculating pricing scenario...')).toHaveCount(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
    if (action === 'switch merchant') {
      await expect(page.getByRole('region', { name: 'Amber Thread' })).toBeVisible();
      await expect(page.getByLabel('Proposed fee rate (%)')).toHaveValue('');
    }
    await page.unroute('**/api/pricing/simulate');
    await run(page, '1');
    await expect(results(page)).toBeVisible();
  });
}
