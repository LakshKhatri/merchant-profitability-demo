import { calculateMerchant, COST_FIELDS } from './profitability.js';

const labels = {
  processingCostsPaise: 'Processing costs',
  refundHandlingCostsPaise: 'Refund handling fees',
  chargebackHandlingCostsPaise: 'Chargeback handling fees',
  fraudLossesPaise: 'Fraud losses borne by the payment company',
  supportCostsPaise: 'Support costs',
};
const formatMoney = (paise) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(paise / 100);

export function explainMerchant(merchant) {
  const result = calculateMerchant(merchant);
  const total = result.totalAttributableCostPaise;
  const shortfall = result.contributionPaise < 0 ? -result.contributionPaise : 0;
  const maximum = Math.max(...COST_FIELDS.map((field) => result[field]));
  const ties = COST_FIELDS.filter((field) => result[field] === maximum);
  const largestCost = total === 0 ? null : {
    field: ties[0], label: labels[ties[0]], amountPaise: maximum,
    percentOfTotalCosts: maximum / total * 100,
    tiedCategories: ties.map((field) => labels[field]),
  };
  const coversProcessingCosts = result.feeRevenuePaise >= result.processingCostsPaise;
  const coversAllAttributableCosts = result.feeRevenuePaise >= total;
  const summary = result.status === 'loss-making'
    ? `Loss-making: fee revenue falls short of total attributable costs by exactly ${formatMoney(shortfall)}.`
    : result.status === 'break-even'
      ? 'Break-even: fee revenue exactly equals total attributable costs.'
      : `Profitable: fee revenue exceeds total attributable costs by ${formatMoney(result.contributionPaise)}.`;
  const suggestions = [];
  if (result.feeRevenuePaise === 0) suggestions.push('Fee revenue is zero. Review whether this recorded zero is expected for the month before considering a pricing change.');
  if (total === 0) suggestions.push('No attributable costs are recorded. Review cost completeness before drawing broader conclusions.');
  if (!coversProcessingCosts) suggestions.push('Fee revenue does not cover processing costs alone. Review the recorded processing charges and fee revenue together; these aggregates do not establish why the gap occurred.');
  else if (!coversAllAttributableCosts) suggestions.push('Fee revenue covers processing costs but not all attributable costs. Review the remaining cost categories and the revenue shortfall together.');
  if (largestCost) suggestions.push(`Review the composition of ${largestCost.label.toLowerCase()} as the largest recorded cost${ties.length > 1 ? ' (tied)' : ''}. Its size alone does not show that it is abnormal or caused a loss.`);
  if (coversAllAttributableCosts) suggestions.push('Fee revenue covers recorded attributable costs for this month. Monitor coverage across future months; this is not a forecast of profitability.');
  return {
    label: 'Rule-based insights', status: result.status, summary, revenueShortfallPaise: shortfall,
    largestCost,
    largestCostSummary: largestCost
      ? `${largestCost.label}${ties.length > 1 ? ` (tied with ${ties.slice(1).map((field) => labels[field]).join(', ')})` : ''} accounts for ${largestCost.percentOfTotalCosts.toFixed(2)}% of total attributable costs.`
      : 'Total attributable costs are zero; there is no largest cost category and cost shares are N/A.',
    coversProcessingCosts, coversAllAttributableCosts,
    coverageSummary: `Fee revenue ${coversProcessingCosts ? 'covers' : 'does not cover'} processing costs alone and ${coversAllAttributableCosts ? 'covers' : 'does not cover'} all attributable costs. Coverage includes exact equality.`,
    suggestions,
    caveat: 'These are rule-based insights, not AI predictions. No benchmarks or causal evidence are available; the largest cost is not a proven cause of losses.',
  };
}
