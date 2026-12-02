import { calculateMerchant } from './profitability.js';

// One unit = 0.0001 percentage points. Percent-to-fraction denominator = 100 * 10000.
const DENOMINATOR = 1000000n;
const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);
export const SCENARIO_ASSUMPTION = 'Scenario assumes unchanged payment volume and costs, with all fee revenue replaced by the proposed percentage-of-GMV fee. Merchant behaviour is not predicted.';

export class PricingValidationError extends Error {
  constructor(message, status = 400) { super(message); this.name = 'PricingValidationError'; this.status = status; }
}

export function parseRate(rate) {
  if (typeof rate !== 'string' || !/^\d{1,3}(?:\.\d{1,4})?$/.test(rate)) {
    throw new PricingValidationError('Proposed fee rate must be a decimal string from 0 to 100 with up to four decimal places (for example "2.1250").');
  }
  const [whole, fraction = ''] = rate.split('.');
  const units = BigInt(whole) * 10000n + BigInt(fraction.padEnd(4, '0'));
  if (units > DENOMINATOR) throw new PricingValidationError('Proposed fee rate must be between 0% and 100%.');
  return units;
}

function formatRate(units) {
  return `${units / 10000n}.${String(units % 10000n).padStart(4, '0')}`;
}

function safeNumber(value, field) {
  if (value > MAX_SAFE || value < -MAX_SAFE) throw new PricingValidationError(`${field} exceeds safe integer paise precision.`);
  return Number(value);
}

export function simulatePricing(merchant, proposedFeeRatePercent) {
  const baseline = calculateMerchant(merchant);
  const units = parseRate(proposedFeeRatePercent);
  if (baseline.gmvPaise === 0) throw new PricingValidationError('Percentage-based simulation is unavailable because GMV is zero.');
  // Exact multiplication; round once to the nearest paise, ties (0.5 paise) upward.
  const revenue = (BigInt(baseline.gmvPaise) * units + DENOMINATOR / 2n) / DENOMINATOR;
  const scenario = calculateMerchant({ ...baseline, feeRevenuePaise: safeNumber(revenue, 'Scenario revenue') });
  return {
    merchantId: baseline.id,
    proposedFeeRatePercent: formatRate(units),
    baseline,
    scenario,
    contributionChangePaise: safeNumber(BigInt(scenario.contributionPaise) - BigInt(baseline.contributionPaise), 'Contribution change'),
    assumption: SCENARIO_ASSUMPTION,
  };
}

export function pricingReference(merchant) {
  const baseline = calculateMerchant(merchant);
  if (baseline.gmvPaise === 0) return {
    effectiveFeeRatePercent: null, breakEvenFeeRatePercent: null,
    breakEvenRateToUsePercent: null, breakEvenContributionPaise: null,
    simulationAvailable: false,
    breakEvenUnavailableReason: 'GMV is zero. Effective and break-even rates are N/A; percentage-based simulation is unavailable.',
  };
  const gmv = BigInt(baseline.gmvPaise);
  const cost = BigInt(baseline.totalAttributableCostPaise);
  // Ceiling is conservative: never round below the mathematical cost/GMV rate.
  const units = (cost * DENOMINATOR + gmv - 1n) / gmv;
  const supported = units <= DENOMINATOR;
  const rate = supported ? formatRate(units) : null;
  const verified = supported ? simulatePricing(baseline, rate).scenario.contributionPaise : null;
  if (verified !== null && verified < 0) throw new Error('Break-even verification failed.');
  return {
    effectiveFeeRatePercent: baseline.feeRevenuePaise / baseline.gmvPaise * 100,
    breakEvenFeeRatePercent: baseline.totalAttributableCostPaise / baseline.gmvPaise * 100,
    breakEvenRateToUsePercent: rate,
    breakEvenContributionPaise: verified,
    simulationAvailable: true,
    breakEvenUnavailableReason: supported ? null : 'The required break-even fee rate exceeds 100%, the supported range. It cannot be applied; the rate has not been clamped.',
  };
}
