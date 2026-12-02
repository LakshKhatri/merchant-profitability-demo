import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createDatabase } from '../../backend/src/db/database.js';
import { migrate } from '../../backend/src/db/migrate.js';
import { seed } from '../../backend/src/db/seed.js';
import { createMerchantRepository } from '../../backend/src/repositories/merchantRepository.js';
import { createApp } from '../../backend/src/app.js';
import { CSV_TEMPLATE, parseCsv } from '../../backend/src/domain/csv.js';
import { money, margin, statusLabels } from '../src/format.js';

test('real isolated CSV import, invalid/repeated preview, dashboard refresh and both exact exports', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  process.loadEnvFile(new URL('../../backend/.env', import.meta.url));
  const schema = `mpi_test_${randomUUID().replaceAll('-', '')}`;
  const db = createDatabase({ schema });
  let server, created = false;
  try {
    expect((await db.query('SELECT to_regnamespace($1) AS s', [schema])).rows[0].s).toBeNull();
    await migrate(db); created = true; await seed(db);
    const repository = createMerchantRepository(db);
    server = createApp({ repository }).listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    await page.route('**/api/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      const response = await route.fetch({ url: base + path });
      await route.fulfill({ response });
    });
    await page.goto('/');
    await expect(page.locator('.summary-card').last()).toContainText('5 / 12');
    const templateDownload = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Download CSV template' }).click();
    expect(await readFile(await (await templateDownload).path(), 'utf8')).toBe(CSV_TEMPLATE);
    const upload = (text) => page.getByLabel('CSV file', { exact: true }).setInputFiles({ name: 'merchants.csv', mimeType: 'text/csv', buffer: Buffer.from(text) });
    await upload(CSV_TEMPLATE.replace('100000,10', '1.5,10'));
    await page.getByRole('button', { name: 'Preview CSV' }).click();
    await expect(page.locator('.csv-preview')).toContainText('CSV row 2 · gmvPaise');
    await expect(page.getByRole('button', { name: 'Confirm import' })).toBeDisabled();
    await page.screenshot({ path: testInfo.outputPath('invalid-preview.png'), fullPage: true });
    await upload(CSV_TEMPLATE);
    await expect(page.locator('.csv-preview')).toHaveCount(0);
    await page.getByRole('button', { name: 'Preview CSV' }).click();
    await expect(page.locator('.csv-preview')).toContainText('1 valid of 1 rows');
    await expect(page.locator('.csv-preview')).toContainText('CSV Demo, Grocery');
    expect((await repository.listMerchants()).length).toBe(12);
    await page.getByRole('button', { name: 'Confirm import' }).click();
    await expect(page.getByText('Imported 1 row(s). Dashboard refreshed. Filters cleared.')).toBeVisible();
    await expect(page.locator('.summary-card').last()).toContainText('5 / 13');
    await expect(page.locator('.summary-card').first()).toContainText('1,54,025.00');
    await expect(page.locator('.summary-card').nth(1)).toContainText('1,28,915.00');
    await expect(page.locator('.summary-card').nth(2)).toContainText('25,110.00');
    await expect(page.getByRole('button', { name: 'CSV Demo, Grocery', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Preview CSV' }).click();
    await expect(page.locator('.csv-preview')).toContainText('Stored record already exists');
    await expect(page.getByRole('button', { name: 'Confirm import' })).toBeDisabled();
    expect((await repository.listMerchants()).length).toBe(13);
    await page.getByLabel('Search merchant').fill('Cedar');
    await page.getByLabel('Profitability status').selectOption('profitable');
    const resultsDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export filtered results CSV' }).click();
    const results = parseCsv(await readFile(await (await resultsDownload).path(), 'utf8'));
    expect(results.length).toBe(2);
    const row = Object.fromEntries(results[0].cells.map((field, i) => [field, results[1].cells[i]]));
    expect(row.id).toBe('M001'); expect(row.feeRevenuePaise).toBe('2500000'); expect(row.contributionPaise).toBe('900000');
    await page.getByRole('button', { name: 'Cedar Basket', exact: true }).click();
    await page.getByLabel('Proposed fee rate (%)', { exact: true }).fill('2.25');
    await page.getByRole('button', { name: 'Simulate', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Before / after comparison' })).toBeVisible();
    const simulationDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export simulator comparison CSV' }).click();
    const simulation = parseCsv(await readFile(await (await simulationDownload).path(), 'utf8'));
    expect(simulation.length).toBe(2);
    const comparison = Object.fromEntries(simulation[0].cells.map((field, i) => [field, simulation[1].cells[i]]));
    expect(simulation[1].cells.slice(0, 4)).toEqual(['M001', 'Cedar Basket', '2026-10', '2.2500']);
    expect(comparison.originalFeeRevenuePaise).toBe('2500000');
    expect(comparison.simulatedFeeRevenuePaise).toBe('2812500');
    expect(comparison.differenceFeeRevenuePaise).toBe('312500');
    expect(comparison.originalContributionPaise).toBe('900000');
    expect(comparison.simulatedContributionPaise).toBe('1212500');
    expect(comparison.differenceContributionPaise).toBe('312500');
    expect(comparison.differenceStatus).toBe('N/A');
    expect(comparison.differenceTransactionCount).toBe('0');
    expect(Number(comparison.differenceContributionMarginPercentagePoints)).toBeCloseTo(7.110187110187113);
    expect((await repository.findMerchant('M001')).feeRevenuePaise).toBe(2500000);
    await page.getByLabel('Proposed fee rate (%)', { exact: true }).fill('3');
    await expect(page.getByRole('button', { name: 'Export simulator comparison CSV' })).toHaveCount(0);

    // Follow the professor's loss-making workflow with real stored records.
    await page.getByLabel('Search merchant').fill('');
    await page.getByLabel('Profitability status').selectOption('loss-making');
    await expect(page.locator('.result-count')).toHaveText('Showing 5 of 13');
    const filteredDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export filtered results CSV' }).click();
    const filtered = parseCsv(await readFile(await (await filteredDownload).path(), 'utf8'));
    expect(filtered).toHaveLength(6);
    const records = filtered.slice(1).map(({ cells }) => Object.fromEntries(filtered[0].cells.map((field, i) => [field, cells[i]])));
    for (const record of records) {
      expect(record.status).toBe('loss-making');
      const screenRow = page.locator('.table-panel tbody tr').filter({ has: page.getByRole('button', { name: record.name, exact: true }) });
      const cells = await screenRow.locator('td').allTextContents();
      expect(cells).toEqual([
        money(Number(record.gmvPaise)), money(Number(record.feeRevenuePaise)),
        money(Number(record.totalAttributableCostPaise)), money(Number(record.contributionPaise)),
        margin(record.contributionMarginPercent === 'N/A' ? null : Number(record.contributionMarginPercent)), statusLabels[record.status],
      ]);
    }
    const storedBefore = await repository.listMerchants();
    const portfolioBefore = await (await page.request.get(base + '/api/portfolio')).json();
    await page.getByRole('button', { name: 'Amber Thread', exact: true }).click();
    await expect(page.locator('.insight-summary')).toContainText('falls short of total attributable costs by exactly ₹550.00');
    await expect(page.locator('.insights')).toContainText('63.60%');
    await page.getByLabel('Proposed fee rate (%)', { exact: true }).fill('2.25');
    await page.getByRole('button', { name: 'Simulate', exact: true }).click();
    const scenario = page.locator('.scenario-results');
    await expect(scenario).toContainText('Contribution change: +₹1,700.00');
    const lossDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export simulator comparison CSV' }).click();
    const lossCsv = parseCsv(await readFile(await (await lossDownload).path(), 'utf8'));
    const loss = Object.fromEntries(lossCsv[0].cells.map((field, i) => [field, lossCsv[1].cells[i]]));
    expect(loss.id).toBe('M002');
    expect(loss.proposedFeeRatePercent).toBe('2.2500');
    expect(loss.originalContributionPaise).toBe('-55000');
    expect(loss.simulatedContributionPaise).toBe('115000');
    expect(loss.differenceContributionPaise).toBe('170000');
    for (const [label, field, format] of [
      ['Fee revenue', 'FeeRevenuePaise', money], ['Attributable costs', 'TotalAttributableCostPaise', money],
      ['Contribution', 'ContributionPaise', money], ['Margin', 'ContributionMarginPercent', margin],
    ]) {
      const cells = await scenario.getByRole('row').filter({ has: page.getByRole('rowheader', { name: label, exact: true }) }).locator('td').allTextContents();
      expect(cells).toEqual([format(Number(loss[`original${field}`])), format(Number(loss[`simulated${field}`]))]);
    }
    await expect(scenario.getByRole('row').filter({ hasText: 'Status' })).toContainText('Loss-making');
    await expect(scenario.getByRole('row').filter({ hasText: 'Status' })).toContainText('Profitable');
    await scenario.scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath('amber-laptop.png') });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await scenario.locator('.table-scroll').evaluate((e) => e.clientWidth === e.scrollWidth)).toBe(true);
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const comparisonScroll = scenario.locator('.table-scroll');
    await comparisonScroll.scrollIntoViewIfNeeded();
    await comparisonScroll.evaluate((e) => { e.scrollLeft = e.scrollWidth; });
    await expect(scenario.getByRole('cell', { name: '₹1,150.00', exact: true })).toBeInViewport();
    await page.screenshot({ path: testInfo.outputPath('amber-mobile.png') });
    expect(await repository.listMerchants()).toEqual(storedBefore);
    expect(await (await page.request.get(base + '/api/portfolio')).json()).toEqual(portfolioBefore);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (created) {
      expect(schema).toMatch(/^mpi_test_[a-f0-9]{32}$/);
      expect((await db.query('SELECT pg_get_userbyid(nspowner) AS owner FROM pg_namespace WHERE nspname=$1', [schema])).rows[0].owner).toBe('merchant_intelligence_app');
      await db.query(`DROP SCHEMA ${db.identifier} CASCADE`);
    }
    await db.close();
  }
});
