import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { sampleMerchants } from '../src/data/sampleMerchants.js';
import { DatabaseUnavailableError } from '../src/db/database.js';
const fixtureRepository = {
  listMerchants: async () => structuredClone(sampleMerchants),
  findMerchant: async (id) => structuredClone(sampleMerchants.find((row) => row.id === id) ?? null),
  checkReady: async () => {},
};

async function withServer(app, run) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  try { await run(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
}

test('health, merchant results, portfolio totals and JSON not-found responses', async () => {
  await withServer(createApp({ repository: fixtureRepository }), async (base) => {
    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await health.json(), { status: 'ok' });
    const merchantResponse = await fetch(`${base}/api/merchants`);
    assert.equal(merchantResponse.status, 200);
    const data = await merchantResponse.json();
    assert.equal(data.dataSource, 'synthetic');
    assert.equal(data.moneyUnit, 'paise');
    assert.equal(data.currency, 'INR');
    assert.equal(data.reportingMonth, '2026-10');
    assert.equal(data.merchants.length, 12);
    assert.equal(data.merchants.find(({ id }) => id === 'M011').contributionMarginPercent, null);
    const portfolioResponse = await fetch(`${base}/api/portfolio`);
    assert.equal(portfolioResponse.status, 200);
    const { portfolio } = await portfolioResponse.json();
    assert.equal(portfolio.contributionPaise, data.merchants.reduce((sum, row) => sum + row.contributionPaise, 0));
    assert.equal(portfolio.feeRevenuePaise, data.merchants.reduce((sum, row) => sum + row.feeRevenuePaise, 0));
    assert.equal((await fetch(`${base}/api/missing`)).status, 404);
  });
});

test('invalid repository data returns a clear error without partial results', async () => {
  await withServer(createApp({ repository: { listMerchants: async () => [{ id: 'invalid' }] } }), async (base) => {
    for (const endpoint of ['merchants', 'portfolio']) {
      const response = await fetch(`${base}/api/${endpoint}`);
      assert.equal(response.status, 500);
      assert.match((await response.json()).error, /Unable to calculate profitability/);
    }
  });
});

test('merchant API includes backend rule-based insights and verified pricing references', async () => {
  await withServer(createApp({ repository: fixtureRepository }), async (base) => {
    const { merchants } = await (await fetch(`${base}/api/merchants`)).json();
    assert.equal(merchants[1].insights.revenueShortfallPaise, 55000);
    assert.equal(merchants[1].pricingReference.breakEvenRateToUsePercent, '2.0809');
    assert.equal(merchants[11].pricingReference.simulationAvailable, false);
  });
});

test('simulation uses server baseline, ignores supplied costs and never updates portfolio or merchants', async () => {
  await withServer(createApp({ repository: fixtureRepository }), async (base) => {
    const read = async (path) => (await fetch(`${base}/api/${path}`)).json();
    const beforeMerchants = await read('merchants');
    const beforePortfolio = await read('portfolio');
    const response = await fetch(`${base}/api/pricing/simulate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ merchantId: 'M001', proposedFeeRatePercent: '2.25', processingCostsPaise: 0, feeRevenuePaise: 999999, gmvPaise: 1 }) });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const result = await response.json();
    assert.equal(result.scenario.feeRevenuePaise, 2812500);
    assert.equal(result.scenario.totalAttributableCostPaise, 1600000);
    assert.equal(result.contributionChangePaise, 312500);
    assert.equal(result.dataSource, 'synthetic');
    assert.match(result.assumption, /Merchant behaviour is not predicted/);
    assert.deepEqual(await read('merchants'), beforeMerchants);
    assert.deepEqual(await read('portfolio'), beforePortfolio);
  });
});

test('simulation API returns 404 for unknown merchants and clear 400 validation errors', async () => {
  await withServer(createApp({ repository: fixtureRepository }), async (base) => {
    const post = (body) => fetch(`${base}/api/pricing/simulate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const missing = await post({ merchantId: 'UNKNOWN', proposedFeeRatePercent: '1' });
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).error, 'Merchant not found.');
    for (const body of [null, {}, { merchantId: 1 }, { merchantId: 'M001', proposedFeeRatePercent: '' }, { merchantId: 'M001', proposedFeeRatePercent: '2.12345' }, { merchantId: 'M001', proposedFeeRatePercent: '-1' }, { merchantId: 'M001', proposedFeeRatePercent: '100.0001' }, { merchantId: 'M012', proposedFeeRatePercent: '1' }]) {
      const response = await post(body);
      assert.equal(response.status, 400);
      assert.equal(typeof (await response.json()).error, 'string');
    }
  });
});

test('simulation API rejects malformed JSON and oversized requests clearly', async () => {
  await withServer(createApp({ repository: fixtureRepository }), async (base) => {
    const post = (body) => fetch(`${base}/api/pricing/simulate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    const malformed = await post('{bad json');
    assert.equal(malformed.status, 400);
    assert.equal((await malformed.json()).error, 'Request body must be valid JSON.');
    assert.equal((await post(JSON.stringify({ padding: 'x'.repeat(17000) }))).status, 413);
  });
});

test('database outage keeps liveness separate and returns 503 without sample fallback', async () => {
  const unavailable = async () => { throw new DatabaseUnavailableError(); };
  await withServer(createApp({ repository: { listMerchants: unavailable, findMerchant: unavailable, checkReady: unavailable } }), async (base) => {
    assert.equal((await fetch(`${base}/api/health`)).status, 200);
    for (const endpoint of ['ready', 'merchants', 'portfolio']) {
      const response = await fetch(`${base}/api/${endpoint}`);
      assert.equal(response.status, 503);
      const body = await response.json();
      assert.equal(body.code, 'DATABASE_UNAVAILABLE');
      assert.equal(body.merchants, undefined);
    }
    const response = await fetch(`${base}/api/pricing/simulate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ merchantId: 'M001', proposedFeeRatePercent: '2' }) });
    assert.equal(response.status, 503);
  });
});