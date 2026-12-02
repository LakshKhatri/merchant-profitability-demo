import { test, expect } from '@playwright/test';

async function openDashboard(page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Portfolio-wide summary' })).toBeVisible();
}

test('loads live API data, INR totals, statuses and zero-revenue N/A margins', async ({ page }) => {
  await openDashboard(page);
  await expect(page.getByText('Synthetic demo data', { exact: true })).toBeVisible();
  await expect(page.getByText('Reporting month: October 2026')).toBeVisible();
  await expect(page.getByText('Backend connected', { exact: true })).toBeVisible();
  await expect(page.getByText('Database ready', { exact: true })).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(12);
  await expect(page.locator('.summary-card').nth(0)).toContainText('₹1,54,000.00');
  await expect(page.locator('.summary-card').nth(1)).toContainText('₹1,28,900.00');
  await expect(page.locator('.summary-card').nth(2)).toContainText('₹25,100.00');
  await expect(page.locator('.summary-card').nth(2)).toContainText('16.30%');
  await expect(page.locator('.summary-card').nth(3)).toContainText('5 / 12');
  await expect(page.getByRole('row').filter({ hasText: 'Brightbridge Learning' })).toContainText('N/A');
  await expect(page.getByRole('row').filter({ hasText: 'Brightbridge Learning' })).toContainText('Loss-making');
  await expect(page.getByRole('row').filter({ hasText: 'Harbor Petals' })).toContainText('Break-even');
  await expect(page.getByRole('row').filter({ hasText: 'Juniper Table' })).toContainText('0.00%');
});

test('search and status filters combine, keep portfolio totals, and show an empty state', async ({ page }) => {
  await openDashboard(page);
  await page.getByLabel('Search merchant').fill('  AMBER  ');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByLabel('Profitability status').selectOption('loss-making');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByLabel('Profitability status').selectOption('profitable');
  await expect(page.getByRole('heading', { name: 'No merchants match these filters' })).toBeVisible();
  await expect(page.locator('.summary-card').first()).toContainText('₹1,54,000.00');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(12);
  await page.getByLabel('Profitability status').selectOption('break-even');
  await expect(page.locator('tbody tr')).toHaveCount(2);
});

test('merchant selection exposes all five cost categories and can be closed', async ({ page }) => {
  await openDashboard(page);
  await page.getByRole('button', { name: 'Cedar Basket', exact: true }).click();
  const detail = page.getByRole('region', { name: 'Cedar Basket' });
  await expect(detail).toBeVisible();
  await expect(detail.locator('.cost-breakdown > div')).toHaveCount(8);
  await expect(detail.locator('.cost-breakdown > div').nth(0)).toContainText('₹14,000.00');
  await expect(detail.locator('.cost-total')).toContainText('₹16,000.00');
  await expect(detail).toContainText('4,200 transactions');
  await page.getByRole('button', { name: 'Close details' }).click();
  await expect(detail).toHaveCount(0);
});

test('loading and failed API states are clear and retry recovers', async ({ page }) => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route('**/api/merchants', async (route) => { await gate; await route.fulfill({ status: 503, json: { error: 'Unavailable' } }); });
  await page.goto('/');
  await expect(page.getByText('Loading merchant results and portfolio totals...')).toBeVisible();
  release();
  await expect(page.getByRole('alert')).toContainText('HTTP 503');
  await expect(page.locator('.summary-card')).toHaveCount(0);
  await page.unroute('**/api/merchants');
  await page.getByRole('button', { name: 'Retry dashboard' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(12);
});

test('empty API dataset shows an explicit empty state and null portfolio margin', async ({ page }) => {
  const response = await page.request.get('/api/portfolio');
  const body = await response.json();
  for (const key of Object.keys(body.portfolio)) {
    if (typeof body.portfolio[key] === 'number') body.portfolio[key] = 0;
  }
  body.portfolio.contributionMarginPercent = null;
  await page.route('**/api/portfolio', (route) => route.fulfill({ json: body }));
  await page.route('**/api/merchants', (route) => route.fulfill({ json: { dataSource: 'synthetic', reportingMonth: '2026-10', merchants: [] } }));
  await openDashboard(page);
  await expect(page.getByRole('heading', { name: 'No merchants in this reporting month' })).toBeVisible();
  await expect(page.locator('.summary-card').nth(2)).toContainText('Portfolio margin: N/A');
});

test('compact connection errors display clearly and mobile layout contains horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/health', (route) => route.fulfill({ status: 503, json: {} }));
  await openDashboard(page);
  await expect(page.getByText(/Backend unavailable: HTTP 503/)).toBeVisible();
  const fitsViewport = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(fitsViewport).toBe(true);
  const scrollsTable = await page.locator('.table-scroll').evaluate((element) => element.scrollWidth > element.clientWidth);
  expect(scrollsTable).toBe(true);
});

test('database unavailability is distinct from backend liveness and recovers without sample fallback', async ({ page }) => {
  await page.route('**/api/ready', (route) => route.fulfill({ status: 503, json: { code: 'DATABASE_UNAVAILABLE', error: 'Database unavailable or not initialized.' } }));
  for (const endpoint of ['merchants', 'portfolio']) await page.route(`**/api/${endpoint}`, (route) => route.fulfill({ status: 503, json: { code: 'DATABASE_UNAVAILABLE', error: 'Database unavailable or not initialized.' } }));
  await page.goto('/');
  await expect(page.getByText('Backend connected', { exact: true })).toBeVisible();
  await expect(page.getByText(/Database unavailable: HTTP 503/)).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Database unavailable or not initialized.');
  await expect(page.locator('.summary-card')).toHaveCount(0);
  await expect(page.getByText('Database ready', { exact: true })).toHaveCount(0);
  await page.unroute('**/api/ready');
  await page.unroute('**/api/merchants');
  await page.unroute('**/api/portfolio');
  await page.getByRole('button', { name: 'Check backend connection' }).click();
  await page.getByRole('button', { name: 'Retry dashboard' }).click();
  await expect(page.getByText('Database ready', { exact: true })).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(12);
});