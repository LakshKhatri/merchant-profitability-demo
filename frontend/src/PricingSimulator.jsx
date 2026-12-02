import { useEffect, useRef, useState } from 'react';
import { money, margin, referenceRate, statusLabels } from './format.js';
import { exportSimulation } from './csv.js';

export default function PricingSimulator({ merchant }) {
  const [rate, setRate] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef(null);
  const reference = merchant.pricingReference;

  useEffect(() => () => {
    const controller = active.current;
    active.current = null;
    controller?.abort();
  }, []);

  function invalidate() {
    const controller = active.current;
    active.current = null;
    controller?.abort();
    setResult(null); setError(''); setBusy(false);
  }

  async function simulate(proposedRate) {
    invalidate();
    if (!/^\d{1,3}(?:\.\d{1,4})?$/.test(proposedRate) || Number(proposedRate) > 100) {
      setError('Enter a fee rate from 0 to 100 with up to four decimal places, for example 2.1250.');
      return;
    }
    if (!reference.simulationAvailable) { setError(reference.breakEvenUnavailableReason); return; }
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch('/api/pricing/simulate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ merchantId: merchant.id, proposedFeeRatePercent: proposedRate }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Simulation returned HTTP ${response.status}.`);
      if (data.merchantId !== merchant.id || data.scenario?.id !== merchant.id || !data.baseline) {
        throw new Error('The API returned an unexpected simulation response.');
      }
      if (active.current === controller) setResult(data);
    } catch (error) {
      if (active.current === controller) setError(error.name === 'AbortError' ? 'Simulation timed out. Please retry.' : error.message);
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) { active.current = null; setBusy(false); }
    }
  }

  function useBreakEven() {
    const proposedRate = reference.breakEvenRateToUsePercent;
    if (proposedRate === null) return;
    setRate(proposedRate);
    simulate(proposedRate);
  }

  return <section className="simulator" aria-labelledby="simulator-title">
    <h3 id="simulator-title">Merchant pricing simulator</h3>
    <p className="section-description">Replace this merchant's existing fee revenue with a proposed percentage of GMV. This is a hypothetical comparison, not a change to recorded data.</p>
    <div className="pricing-references">
      <p><strong>Current effective fee rate</strong><span>{referenceRate(reference.effectiveFeeRatePercent)}</span><small>Existing fee revenue / GMV × 100. This is not a known contractual rate.</small></p>
      <p><strong>Break-even fee rate</strong><span>{referenceRate(reference.breakEvenFeeRatePercent)}</span><small>Total attributable cost / GMV × 100. Reference display is approximate.</small></p>
    </div>
    {reference.breakEvenUnavailableReason && <p className="simulation-note">{reference.breakEvenUnavailableReason}</p>}
    {reference.breakEvenRateToUsePercent !== null && <p className="simulation-note">Supported break-even rate: {reference.breakEvenRateToUsePercent}% (rounded up to four decimal places). Backend verification gives contribution {money(reference.breakEvenContributionPaise)}, which is non-negative.</p>}
    <form noValidate onSubmit={(event) => { event.preventDefault(); simulate(rate); }}>
      <label htmlFor="proposed-fee-rate">Proposed fee rate (%)</label>
      <div className="simulation-controls"><input id="proposed-fee-rate" type="text" inputMode="decimal" autoComplete="off" placeholder="e.g. 2.1250" value={rate} disabled={!reference.simulationAvailable} aria-describedby="rate-help" aria-invalid={Boolean(error)} onChange={(event) => { invalidate(); setRate(event.target.value); }} />
        <button type="submit" disabled={busy || !reference.simulationAvailable}>{busy ? 'Simulating...' : 'Simulate'}</button>
        <button type="button" className="quiet" onClick={() => { invalidate(); setRate(''); }}>Reset</button>
        <button type="button" className="quiet" disabled={reference.breakEvenRateToUsePercent === null} onClick={useBreakEven}>Use break-even rate</button>
      </div>
      <p id="rate-help" className="simulation-note">0% to 100%, up to four decimal places. Revenue is rounded once to the nearest paise; a half paise rounds up.</p>
    </form>
    {busy && <p role="status">Calculating pricing scenario...</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {result && <section className="scenario-results" aria-labelledby="scenario-title">
      <h3 id="scenario-title">Before / after comparison</h3>
      <button className="quiet" onClick={() => exportSimulation(result)}>Export simulator comparison CSV</button>
      <p>Proposed fee rate: {result.proposedFeeRatePercent}% · {merchant.name}</p>
      <div className="table-scroll"><table><caption className="sr-only">Baseline and simulated results for {merchant.name}</caption><thead><tr><th scope="col">Metric</th><th scope="col">Before</th><th scope="col">After</th></tr></thead><tbody>
        {[
          ['Fee revenue', money(result.baseline.feeRevenuePaise), money(result.scenario.feeRevenuePaise)],
          ['Attributable costs', money(result.baseline.totalAttributableCostPaise), money(result.scenario.totalAttributableCostPaise)],
          ['Contribution', money(result.baseline.contributionPaise), money(result.scenario.contributionPaise)],
          ['Margin', margin(result.baseline.contributionMarginPercent), margin(result.scenario.contributionMarginPercent)],
          ['Status', statusLabels[result.baseline.status], statusLabels[result.scenario.status]],
        ].map(([label, before, after]) => <tr key={label}><th scope="row">{label}</th><td>{before}</td><td>{after}</td></tr>)}
      </tbody></table></div>
      <p className={`contribution-change ${result.contributionChangePaise < 0 ? 'negative' : 'positive'}`}>Contribution change: {result.contributionChangePaise > 0 ? '+' : ''}{money(result.contributionChangePaise)}</p>
      <p className="scenario-assumption">{result.assumption}</p>
    </section>}
  </section>;
}
