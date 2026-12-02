import test from 'node:test';
import assert from 'node:assert/strict';
import { simulatePricing, pricingReference, parseRate } from '../src/domain/pricing.js';
import { explainMerchant } from '../src/domain/explanations.js';
import { calculatePortfolio } from '../src/domain/profitability.js';
import { sampleMerchants } from '../src/data/sampleMerchants.js';
const listMerchants = async () => structuredClone(sampleMerchants);

const merchant = (overrides = {}) => ({
  id: 'TEST', name: 'Fictional Test', category: 'Test', reportingMonth: '2026-10',
  gmvPaise: 10000, transactionCount: 5, feeRevenuePaise: 300,
  processingCostsPaise: 100, refundHandlingCostsPaise: 20, chargebackHandlingCostsPaise: 30,
  fraudLossesPaise: 40, supportCostsPaise: 10, ...overrides,
});
const zeroCosts = { processingCostsPaise: 0, refundHandlingCostsPaise: 0, chargebackHandlingCostsPaise: 0, fraudLossesPaise: 0, supportCostsPaise: 0 };

test('hand calculation: Cedar 2.25% of 125000000 paise = 2812500; contribution 1212500; change 312500', () => {
  // Independent arithmetic: INR 12,50,000 * 0.0225 = INR 28,125;
  // minus INR 16,000 costs = INR 12,125; versus INR 9,000 baseline = INR 3,125 increase.
  const result = simulatePricing(sampleMerchants[0], '2.25');
  assert.equal(result.scenario.feeRevenuePaise, 2812500);
  assert.equal(result.scenario.totalAttributableCostPaise, 1600000);
  assert.equal(result.scenario.contributionPaise, 1212500);
  assert.equal(result.contributionChangePaise, 312500);
  assert.equal(result.scenario.contributionMarginPercent, 1212500 / 2812500 * 100);
  assert.equal(result.scenario.status, 'profitable');
});

test('higher, lower, exact break-even and zero fee scenarios', () => {
  const high = simulatePricing(merchant(), '4');
  assert.equal(high.scenario.feeRevenuePaise, 400);
  assert.equal(high.scenario.contributionPaise, 200);
  assert.equal(high.contributionChangePaise, 100);
  const low = simulatePricing(merchant(), '1');
  assert.equal(low.scenario.contributionPaise, -100);
  assert.equal(low.scenario.status, 'loss-making');
  assert.equal(low.contributionChangePaise, -200);
  assert.equal(simulatePricing(merchant(), '2').scenario.status, 'break-even');
  const zero = simulatePricing(merchant(), '0');
  assert.equal(zero.scenario.feeRevenuePaise, 0);
  assert.equal(zero.scenario.contributionPaise, -200);
  assert.equal(zero.scenario.contributionMarginPercent, null);
});

test('replaces all baseline revenue and handles zero baseline revenue', () => {
  const result = simulatePricing(merchant({ feeRevenuePaise: 0 }), '3');
  assert.equal(result.baseline.contributionMarginPercent, null);
  assert.equal(result.scenario.feeRevenuePaise, 300);
  assert.equal(result.contributionChangePaise, 300);
});

test('rounds revenue once to nearest paise, with exactly half a paise rounded upward', () => {
  assert.equal(simulatePricing(merchant({ gmvPaise: 100 }), '0.5').scenario.feeRevenuePaise, 1);
  assert.equal(simulatePricing(merchant({ gmvPaise: 100 }), '0.4999').scenario.feeRevenuePaise, 0);
  assert.equal(simulatePricing(merchant({ gmvPaise: 100 }), '0.5001').scenario.feeRevenuePaise, 1);
  assert.equal(simulatePricing(merchant({ gmvPaise: 12345 }), '1.2345').scenario.feeRevenuePaise, 152); // 152.399025 paise
});

test('exact multiplication supports safe integer limit without floating-point intermediate overflow', () => {
  const input = merchant({ gmvPaise: Number.MAX_SAFE_INTEGER, feeRevenuePaise: 0, ...zeroCosts });
  assert.equal(simulatePricing(input, '100.0000').scenario.feeRevenuePaise, Number.MAX_SAFE_INTEGER);
  assert.throws(() => simulatePricing({ ...input, gmvPaise: Number.MAX_SAFE_INTEGER + 1 }, '100'), TypeError);
  assert.throws(() => simulatePricing(merchant({ processingCostsPaise: Number.MAX_SAFE_INTEGER }), '1'), RangeError);
});

test('accepts exact four-decimal rates and rejects invalid lexical, precision and range inputs', () => {
  assert.equal(parseRate('2.1250'), 21250n);
  assert.equal(parseRate('0.0001'), 1n);
  assert.equal(parseRate('100.0000'), 1000000n);
  for (const rate of ['', ' ', ' 2 ', '-1', '+1', '101', '100.0001', '2.12345', '1e1', '1,5', 'NaN', 'Infinity', '.5', '2.', '1.00000', null, undefined, 2, {}, [], '999999999999999999999']) {
    assert.throws(() => parseRate(rate), (error) => error.status === 400);
  }
});

test('zero GMV has N/A references and cannot be simulated even when all costs are zero', () => {
  for (const input of [merchant({ gmvPaise: 0 }), merchant({ gmvPaise: 0, feeRevenuePaise: 0, ...zeroCosts })]) {
    const refs = pricingReference(input);
    assert.equal(refs.effectiveFeeRatePercent, null);
    assert.equal(refs.breakEvenFeeRatePercent, null);
    assert.equal(refs.breakEvenRateToUsePercent, null);
    assert.equal(refs.simulationAvailable, false);
    assert.throws(() => simulatePricing(input, '1'), /GMV is zero/);
  }
});

test('zero cost and zero revenue with positive GMV has a verified 0% break-even action', () => {
  const input = merchant({ feeRevenuePaise: 0, ...zeroCosts });
  const refs = pricingReference(input);
  assert.equal(refs.effectiveFeeRatePercent, 0);
  assert.equal(refs.breakEvenFeeRatePercent, 0);
  assert.equal(refs.breakEvenRateToUsePercent, '0.0000');
  assert.equal(refs.breakEvenContributionPaise, 0);
  assert.equal(simulatePricing(input, '0').scenario.contributionMarginPercent, null);
  assert.equal(simulatePricing(input, '0').scenario.status, 'break-even');
});

test('break-even action rounds UP to four decimals and verifies nonnegative contribution', () => {
  const refs = pricingReference(sampleMerchants[1]);
  assert.equal(refs.breakEvenRateToUsePercent, '2.0809');
  assert.equal(refs.breakEvenContributionPaise, 12); // 68,000,000 * 0.020809 = 1,415,012 paise
  assert.equal(pricingReference(merchant({ gmvPaise: 3, ...zeroCosts, supportCostsPaise: 1 })).breakEvenRateToUsePercent, '33.3334');
  for (const input of sampleMerchants.filter(({ gmvPaise }) => gmvPaise > 0)) {
    const reference = pricingReference(input);
    assert.ok(simulatePricing(input, reference.breakEvenRateToUsePercent).scenario.contributionPaise >= 0);
  }
});

test('break-even above supported range is explained and never clamped, including a tiny excess', () => {
  const refs = pricingReference(merchant({ gmvPaise: 100 }));
  assert.equal(refs.breakEvenFeeRatePercent, 200);
  assert.equal(refs.breakEvenRateToUsePercent, null);
  assert.equal(refs.simulationAvailable, true);
  assert.match(refs.breakEvenUnavailableReason, /exceeds 100%/);
  const tinyExcess = pricingReference(merchant({ gmvPaise: 100000000, ...zeroCosts, supportCostsPaise: 100000001 }));
  assert.equal(tinyExcess.breakEvenRateToUsePercent, null);
});

test('simulations keep GMV, counts, costs, raw dataset and portfolio totals unchanged', async () => {
  const before = await listMerchants();
  const totals = calculatePortfolio(before);
  for (const input of before.filter(({ gmvPaise }) => gmvPaise > 0)) {
    const snapshot = structuredClone(input);
    const { scenario } = simulatePricing(input, '7.1234');
    assert.deepEqual(input, snapshot);
    for (const field of ['gmvPaise', 'transactionCount', ...Object.keys(zeroCosts)]) assert.equal(scenario[field], input[field]);
  }
  assert.deepEqual(await listMerchants(), before);
  assert.deepEqual(calculatePortfolio(await listMerchants()), totals);
});

test('loss explanations give exact shortfall, largest cost share and cost coverage without causal claims', () => {
  const result = explainMerchant(sampleMerchants[1]);
  assert.equal(result.label, 'Rule-based insights');
  assert.equal(result.status, 'loss-making');
  assert.equal(result.revenueShortfallPaise, 55000);
  assert.match(result.summary, /550\.00/);
  assert.equal(result.largestCost.field, 'processingCostsPaise');
  assert.equal(result.largestCost.percentOfTotalCosts, 900000 / 1415000 * 100);
  assert.equal(result.coversProcessingCosts, true);
  assert.equal(result.coversAllAttributableCosts, false);
  assert.match(result.caveat, /not AI predictions/);
  assert.match(result.caveat, /No benchmarks or causal evidence/);
  assert.ok(result.suggestions.some((text) => text.includes('does not show that it is abnormal')));
});

test('profitable and break-even explanations classify exact coverage, including zero costs', () => {
  assert.equal(explainMerchant(merchant()).status, 'profitable');
  const exact = explainMerchant(merchant({ feeRevenuePaise: 200 }));
  assert.equal(exact.status, 'break-even');
  assert.equal(exact.coversAllAttributableCosts, true);
  const zero = explainMerchant(merchant({ feeRevenuePaise: 0, ...zeroCosts }));
  assert.equal(zero.largestCost, null);
  assert.match(zero.largestCostSummary, /N\/A/);
  assert.equal(zero.coversProcessingCosts, true);
  assert.equal(zero.coversAllAttributableCosts, true);
  assert.ok(zero.suggestions.some((text) => text.includes('completeness')));
});

test('zero-revenue losses explain processing coverage and ties disclose all largest categories', () => {
  const zero = explainMerchant(merchant({ feeRevenuePaise: 0 }));
  assert.equal(zero.revenueShortfallPaise, 200);
  assert.equal(zero.coversProcessingCosts, false);
  assert.equal(zero.coversAllAttributableCosts, false);
  const tied = explainMerchant(merchant({ supportCostsPaise: 100 }));
  assert.equal(tied.largestCost.tiedCategories.length, 2);
  assert.match(tied.largestCostSummary, /tied with Support costs/);
});
