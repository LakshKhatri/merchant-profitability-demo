import { expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { CSV_TEMPLATE, parseCsv } from '../../backend/src/domain/csv.js';
import { money, margin } from '../src/format.js';

// Read-only verification: the save attempts must return 403 before any write.
export async function verifyDemo(page, baseURL) {
  const origin = new URL(baseURL).origin;
  const unexpected = [];
  page.on('request', (request) => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== origin) unexpected.push(request.url());
  });
  await page.goto(baseURL, { timeout: 120000 });
  await expect(page.getByText('Database ready', { exact: true })).toBeVisible({ timeout: 120000 });
  await expect(page.locator('.summary-card').nth(0)).toContainText('1,54,000.00');
  await expect(page.locator('.summary-card').nth(1)).toContainText('1,28,900.00');
  await expect(page.locator('.summary-card').nth(2)).toContainText('25,100.00');
  await expect(page.locator('.summary-card').nth(3)).toContainText('5 / 12');
  const get = async (path) => {
    const response = await page.request.get(origin + path);
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const before = await get('/api/merchants');
  const portfolio = await get('/api/portfolio');
  expect(before.merchants).toHaveLength(12);
  expect(portfolio.portfolio).toMatchObject({ merchantCount: 12, feeRevenuePaise: 15400000, totalAttributableCostPaise: 12890000, contributionPaise: 2510000, lossMakingMerchantCount: 5 });
  await expect(page.getByText(/Saving CSV imports is disabled on this shared demo/)).toBeVisible();
  const templateEvent = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download CSV template' }).click();
  expect(await readFile(await (await templateEvent).path(), 'utf8')).toBe(CSV_TEMPLATE);
  await page.getByLabel('CSV file', { exact: true }).setInputFiles({ name: 'demo.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV_TEMPLATE) });
  await page.getByRole('button', { name: 'Preview CSV' }).click();
  await expect(page.locator('.csv-preview')).toContainText('1 valid of 1 rows');
  await expect(page.locator('.csv-preview')).toContainText('Preview only; saving is disabled.');
  await expect(page.getByRole('button', { name: 'Confirm import' })).toBeDisabled();
  for (const data of [{ csv: CSV_TEMPLATE }, { csv: CSV_TEMPLATE, previewToken: 'forged-token' }]) {
    const denied = await page.request.post(origin + '/api/csv/import', { data });
    expect(denied.status()).toBe(403);
    expect((await denied.json()).code).toBe('IMPORT_DISABLED');
  }
  await page.getByLabel('Profitability status').selectOption('loss-making');
  await expect(page.locator('.result-count')).toHaveText('Showing 5 of 12');
  const filteredEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export filtered results CSV' }).click();
  const filtered = parseCsv(await readFile(await (await filteredEvent).path(), 'utf8'));
  expect(filtered).toHaveLength(6);
  const csvRecords = filtered.slice(1).map(({ cells }) => Object.fromEntries(filtered[0].cells.map((key, i) => [key, cells[i]])));
  for (const record of csvRecords) {
    expect(record.status).toBe('loss-making');
    const screenRow = page.locator('.table-panel tbody tr').filter({ has: page.getByRole('button', { name: record.name, exact: true }) });
    await expect(screenRow).toContainText(money(Number(record.contributionPaise)));
    await expect(screenRow).toContainText(money(Number(record.feeRevenuePaise)));
    await expect(screenRow).toContainText(money(Number(record.totalAttributableCostPaise)));
    await expect(screenRow).toContainText(margin(record.contributionMarginPercent === 'N/A' ? null : Number(record.contributionMarginPercent)));
  }
  await page.getByRole('button', { name: 'Amber Thread', exact: true }).click();
  await expect(page.locator('.insight-summary')).toContainText('550.00');
  await expect(page.locator('.insights')).toContainText('63.60%');
  await page.getByLabel('Proposed fee rate (%)', { exact: true }).fill('2.25');
  await page.getByRole('button', { name: 'Simulate', exact: true }).click();
  const comparison = page.locator('.scenario-results');
  await expect(comparison).toContainText('1,700.00');
  await expect(comparison.getByRole('row').filter({ hasText: 'Contribution' })).toContainText('1,150.00');
  const simulationEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export simulator comparison CSV' }).click();
  const csv = parseCsv(await readFile(await (await simulationEvent).path(), 'utf8'));
  expect(csv).toHaveLength(2);
  const record = Object.fromEntries(csv[0].cells.map((key, i) => [key, csv[1].cells[i]]));
  expect(record).toMatchObject({ id: 'M002', proposedFeeRatePercent: '2.2500', originalFeeRevenuePaise: '1360000', simulatedFeeRevenuePaise: '1530000', originalContributionPaise: '-55000', simulatedContributionPaise: '115000', differenceContributionPaise: '170000', originalTotalAttributableCostPaise: '1415000', simulatedTotalAttributableCostPaise: '1415000' });
  for (const [label, field, format] of [
    ['Fee revenue', 'FeeRevenuePaise', money], ['Attributable costs', 'TotalAttributableCostPaise', money],
    ['Contribution', 'ContributionPaise', money], ['Margin', 'ContributionMarginPercent', margin],
  ]) {
    const cells = await comparison.getByRole('row').filter({ has: page.getByRole('rowheader', { name: label, exact: true }) }).locator('td').allTextContents();
    expect(cells).toEqual([format(Number(record[`original${field}`])), format(Number(record[`simulated${field}`]))]);
  }
  expect(await comparison.getByRole('row').filter({ hasText: 'Status' }).locator('td').allTextContents()).toEqual(['Loss-making', 'Profitable']);
  expect(await get('/api/merchants')).toEqual(before);
  expect(await get('/api/portfolio')).toEqual(portfolio);
  expect(unexpected).toEqual([]);
}
