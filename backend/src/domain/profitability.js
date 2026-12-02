export const COST_FIELDS = Object.freeze([
  'processingCostsPaise',
  'refundHandlingCostsPaise',
  'chargebackHandlingCostsPaise',
  'fraudLossesPaise',
  'supportCostsPaise',
]);
const MONEY_FIELDS = ['gmvPaise', 'feeRevenuePaise', ...COST_FIELDS];

function nonNegativeInteger(value, field) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError(`${field} must be a non-negative safe integer.`);
  }
}

function sum(values, field) {
  return values.reduce((total, value) => {
    const next = total + value;
    if (!Number.isSafeInteger(next)) throw new RangeError(`${field} exceeds safe integer precision.`);
    return next;
  }, 0);
}

export function calculateMerchant(merchant) {
  if (!merchant || typeof merchant !== 'object' || Array.isArray(merchant)) {
    throw new TypeError('Merchant must be an object.');
  }
  for (const field of ['id', 'name', 'category']) {
    if (typeof merchant[field] !== 'string' || !merchant[field].trim()) {
      throw new TypeError(`${field} must be a non-empty string.`);
    }
  }
  if (typeof merchant.reportingMonth !== 'string' || !/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(merchant.reportingMonth)) {
    throw new TypeError('reportingMonth must use YYYY-MM with a valid month.');
  }
  for (const field of MONEY_FIELDS) nonNegativeInteger(merchant[field], field);
  nonNegativeInteger(merchant.transactionCount, 'transactionCount');
  const totalAttributableCostPaise = sum(COST_FIELDS.map((field) => merchant[field]), 'Total attributable cost');
  const contributionPaise = merchant.feeRevenuePaise - totalAttributableCostPaise;
  return {
    id: merchant.id, name: merchant.name, category: merchant.category,
    reportingMonth: merchant.reportingMonth, transactionCount: merchant.transactionCount,
    ...Object.fromEntries(MONEY_FIELDS.map((field) => [field, merchant[field]])),
    totalAttributableCostPaise,
    contributionPaise,
    contributionMarginPercent: merchant.feeRevenuePaise === 0 ? null : contributionPaise / merchant.feeRevenuePaise * 100,
    status: contributionPaise > 0 ? 'profitable' : contributionPaise < 0 ? 'loss-making' : 'break-even',
  };
}

export function calculatePortfolio(merchants) {
  if (!Array.isArray(merchants)) throw new TypeError('Merchants must be an array.');
  const results = merchants.map(calculateMerchant);
  if (new Set(results.map(({ id }) => id)).size !== results.length) throw new TypeError('Merchant IDs must be unique.');
  const months = new Set(results.map(({ reportingMonth }) => reportingMonth));
  if (months.size > 1) throw new TypeError('Portfolio must contain a single reporting month.');
  const totals = Object.fromEntries([...MONEY_FIELDS, 'transactionCount', 'totalAttributableCostPaise'].map((field) => [field, sum(results.map((merchant) => merchant[field]), field)]));
  const contributionPaise = totals.feeRevenuePaise - totals.totalAttributableCostPaise;
  return {
    reportingMonth: results[0]?.reportingMonth ?? null,
    merchantCount: results.length,
    ...totals,
    contributionPaise,
    contributionMarginPercent: totals.feeRevenuePaise === 0 ? null : contributionPaise / totals.feeRevenuePaise * 100,
    profitableMerchantCount: results.filter(({ status }) => status === 'profitable').length,
    lossMakingMerchantCount: results.filter(({ status }) => status === 'loss-making').length,
    breakEvenMerchantCount: results.filter(({ status }) => status === 'break-even').length,
  };
}
