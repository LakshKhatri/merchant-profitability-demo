import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMerchant, calculatePortfolio, COST_FIELDS } from '../src/domain/profitability.js';
import { sampleMerchants } from '../src/data/sampleMerchants.js';
const listMerchants = async () => structuredClone(sampleMerchants);

const merchant = (overrides = {}) => ({
  id: 'TEST01', name: 'Fictional Test Merchant', category: 'Test', reportingMonth: '2026-10',
  gmvPaise: 500000, transactionCount: 100, feeRevenuePaise: 10000,
  processingCostsPaise: 2000, refundHandlingCostsPaise: 500,
  chargebackHandlingCostsPaise: 500, fraudLossesPaise: 500, supportCostsPaise: 500,
  ...overrides,
});

test('sums all five mutually exclusive costs and calculates exact paise contribution', () => {
  const input = merchant();
  const result = calculateMerchant(input);
  assert.equal(result.totalAttributableCostPaise, 4000);
  assert.equal(result.contributionPaise, 6000);
  assert.equal(result.contributionMarginPercent, 60);
  assert.equal(result.status, 'profitable');
  assert.equal(input.contributionPaise, undefined, 'does not mutate input');
});

test('classifies a loss and a one-paisa difference without a rounding tolerance', () => {
  assert.equal(calculateMerchant(merchant({ feeRevenuePaise: 3999 })).contributionPaise, -1);
  assert.equal(calculateMerchant(merchant({ feeRevenuePaise: 3999 })).status, 'loss-making');
  assert.equal(calculateMerchant(merchant({ feeRevenuePaise: 4001 })).status, 'profitable');
});

test('exact break-even has zero contribution and zero margin', () => {
  const result = calculateMerchant(merchant({ feeRevenuePaise: 4000 }));
  assert.equal(result.contributionPaise, 0);
  assert.equal(result.contributionMarginPercent, 0);
  assert.equal(result.status, 'break-even');
});

test('zero revenue with costs is loss-making and has null margin', () => {
  const result = calculateMerchant(merchant({ feeRevenuePaise: 0 }));
  assert.equal(result.contributionPaise, -4000);
  assert.equal(result.contributionMarginPercent, null);
  assert.equal(result.status, 'loss-making');
});

test('zero revenue and zero costs are break-even with null margin', () => {
  const result = calculateMerchant(merchant({ feeRevenuePaise: 0, ...Object.fromEntries(COST_FIELDS.map((field) => [field, 0])) }));
  assert.equal(result.contributionPaise, 0);
  assert.equal(result.contributionMarginPercent, null);
  assert.equal(result.status, 'break-even');
});

for (const field of ['gmvPaise', 'feeRevenuePaise', ...COST_FIELDS, 'transactionCount']) {
  test(`rejects missing, negative, fractional, nonnumeric and unsafe ${field}`, () => {
    for (const invalid of [undefined, null, -1, 1.25, '100', NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, true]) {
      assert.throws(() => calculateMerchant(merchant({ [field]: invalid })), { name: 'TypeError' });
    }
    const missing = merchant(); delete missing[field];
    assert.throws(() => calculateMerchant(missing), { name: 'TypeError' });
  });
}

test('validates merchant metadata and real month syntax', () => {
  for (const input of [null, [], 'merchant', {}, merchant({ id: '' }), merchant({ name: ' ' }), merchant({ category: null }), merchant({ reportingMonth: '2026-13' }), merchant({ reportingMonth: '2026-1' })]) {
    assert.throws(() => calculateMerchant(input), { name: 'TypeError' });
  }
});

test('rejects cost and portfolio sums beyond safe integer precision', () => {
  assert.throws(() => calculateMerchant(merchant({ processingCostsPaise: Number.MAX_SAFE_INTEGER })), RangeError);
  assert.throws(() => calculatePortfolio([merchant({ id: 'A', gmvPaise: Number.MAX_SAFE_INTEGER }), merchant({ id: 'B' })]), RangeError);
});

test('portfolio aggregates raw inputs and uses total contribution / total fee revenue', () => {
  const input = [merchant(), merchant({ id: 'B', feeRevenuePaise: 1000, processingCostsPaise: 0 }), merchant({ id: 'C', feeRevenuePaise: 0, processingCostsPaise: 0, refundHandlingCostsPaise: 0, chargebackHandlingCostsPaise: 0, fraudLossesPaise: 0 })];
  const result = calculatePortfolio(input);
  assert.equal(result.merchantCount, 3);
  assert.equal(result.gmvPaise, 1500000);
  assert.equal(result.transactionCount, 300);
  assert.equal(result.feeRevenuePaise, 11000);
  assert.equal(result.totalAttributableCostPaise, 6500);
  assert.equal(result.contributionPaise, 4500);
  assert.equal(result.contributionMarginPercent, 4500 / 11000 * 100);
  assert.notEqual(result.contributionMarginPercent, (60 + -100) / 2);
  assert.equal(result.profitableMerchantCount, 1);
  assert.equal(result.lossMakingMerchantCount, 2);
  assert.equal(result.breakEvenMerchantCount, 0);
  for (const field of COST_FIELDS) assert.equal(result[field], input.reduce((sum, row) => sum + row[field], 0));
});

test('zero-revenue and empty portfolios have null margins', () => {
  assert.equal(calculatePortfolio([merchant({ feeRevenuePaise: 0 })]).contributionMarginPercent, null);
  const empty = calculatePortfolio([]);
  assert.equal(empty.contributionMarginPercent, null);
  assert.equal(empty.contributionPaise, 0);
  assert.equal(empty.merchantCount, 0);
  assert.equal(empty.reportingMonth, null);
});

test('rejects duplicate IDs, mixed months and malformed collections', () => {
  assert.throws(() => calculatePortfolio([merchant(), merchant()]), /unique/);
  assert.throws(() => calculatePortfolio([merchant(), merchant({ id: 'B', reportingMonth: '2026-09' })]), /single reporting month/);
  assert.throws(() => calculatePortfolio(null), TypeError);
});

test('deterministic sample contains 12 fictional merchants and all required edge cases', async () => {
  assert.equal(sampleMerchants.length, 12);
  assert.deepEqual(await listMerchants(), await listMerchants());
  const firstRead = await listMerchants(); firstRead[0].name = 'Changed locally';
  assert.equal((await listMerchants())[0].name, 'Cedar Basket');
  const result = calculatePortfolio(sampleMerchants);
  assert.equal(result.reportingMonth, '2026-10');
  assert.equal(result.feeRevenuePaise, 15400000);
  assert.equal(result.totalAttributableCostPaise, 12890000);
  assert.equal(result.contributionPaise, 2510000);
  assert.equal(result.lossMakingMerchantCount, 5);
  assert.equal(result.profitableMerchantCount, 5);
  assert.equal(result.breakEvenMerchantCount, 2);
  assert.equal(sampleMerchants.filter(({ feeRevenuePaise }) => feeRevenuePaise === 0).length, 2);
});
