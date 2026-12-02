import { useEffect, useRef } from 'react';
import PricingSimulator from './PricingSimulator.jsx';
import { money, count } from './format.js';

const costs = [
  ['processingCostsPaise', 'Processing costs'],
  ['refundHandlingCostsPaise', 'Refund handling fees'],
  ['chargebackHandlingCostsPaise', 'Chargeback handling fees'],
  ['fraudLossesPaise', 'Fraud losses borne by payment company'],
  ['supportCostsPaise', 'Support costs'],
];

export default function MerchantDetails({ merchant, month, onClose }) {
  const insights = merchant.insights;
  const heading = useRef(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'start' });
  }, []);
  return <section className="detail-panel" id="merchant-detail" aria-labelledby="detail-title">
    <div className="table-heading"><div><p className="eyebrow">MERCHANT COST BREAKDOWN</p><h2 id="detail-title" ref={heading} tabIndex={-1}>{merchant.name}</h2><p>{merchant.id} · {merchant.category} · {count(merchant.transactionCount)} transactions · {month}</p></div><button className="quiet" onClick={onClose}>Close details</button></div>
    <dl className="cost-breakdown">
      {costs.map(([field, label]) => <div key={field}><dt>{label}</dt><dd>{money(merchant[field])}</dd></div>)}
      <div><dt>Fee revenue</dt><dd>{money(merchant.feeRevenuePaise)}</dd></div>
      <div className="cost-total"><dt>Total attributable cost</dt><dd>{money(merchant.totalAttributableCostPaise)}</dd></div>
      <div><dt>Contribution (fee revenue − attributable cost)</dt><dd className={merchant.contributionPaise < 0 ? 'negative' : 'positive'}>{money(merchant.contributionPaise)}</dd></div>
    </dl>
    <p className="detail-note">Costs are mutually exclusive. Refund handling fees exclude refunded purchase amounts. Fraud losses include only losses borne by the payment company. {merchant.feeRevenuePaise === 0 && 'Fee revenue is zero; margin is N/A.'} {merchant.totalAttributableCostPaise === 0 && 'No attributable costs are recorded.'}</p>
    <section className="insights" aria-labelledby="insights-title"><h3 id="insights-title">{insights.label}</h3><p className="insight-summary">{insights.summary}</p><p>{insights.largestCostSummary}</p><p>{insights.coverageSummary}</p><h4>Review suggestions</h4><ul>{insights.suggestions.map((suggestion) => <li key={suggestion}>{suggestion}</li>)}</ul><p className="simulation-note">{insights.caveat}</p></section>
    <PricingSimulator merchant={merchant} />
  </section>;
}
