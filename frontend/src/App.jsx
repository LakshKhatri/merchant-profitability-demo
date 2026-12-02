import { useCallback, useEffect, useRef, useState } from 'react';
import HealthIndicator from './HealthIndicator.jsx';
import MerchantDetails from './MerchantDetails.jsx';
import CsvImport from './CsvImport.jsx';
import { exportResults } from './csv.js';
import { money, count, margin, statusLabels } from './format.js';


async function getJson(path, signal) {
  const response = await fetch(path, { signal, cache: 'no-store' });
  if (!response.ok) {
    const details = await response.json().catch(() => ({}));
    throw new Error(`${path} returned HTTP ${response.status}. ${details.error || 'Data service unavailable.'}`);
  }
  return response.json();
}

export default function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const active = useRef(null);

  const load = useCallback(async () => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setLoading(true); setError(''); setData(null);
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const [merchantResponse, portfolioResponse] = await Promise.all([
        getJson('/api/merchants', controller.signal), getJson('/api/portfolio', controller.signal),
      ]);
      if (merchantResponse.dataSource !== 'synthetic' || portfolioResponse.dataSource !== 'synthetic' ||
          !Array.isArray(merchantResponse.merchants) || !portfolioResponse.portfolio ||
          merchantResponse.reportingMonth !== portfolioResponse.reportingMonth ||
          merchantResponse.merchants.length !== portfolioResponse.portfolio.merchantCount) {
        throw new Error('The API returned an unexpected dashboard response.');
      }
      if (active.current === controller) setData({ merchants: merchantResponse.merchants, portfolio: portfolioResponse.portfolio, month: merchantResponse.reportingMonth });
    } catch (error) {
      if (active.current === controller) setError(`${error.name === 'AbortError' ? 'Dashboard request timed out.' : error.message} Check the data service and database, then retry.`);
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) { active.current = null; setLoading(false); }
    }
  }, []);

  useEffect(() => {
    load();
    return () => { const controller = active.current; active.current = null; controller?.abort(); };
  }, [load]);

  const merchants = data?.merchants ?? [];
  const visible = merchants.filter((merchant) => merchant.name.toLowerCase().includes(query.trim().toLowerCase()) && (status === 'all' || merchant.status === status));
  const selected = visible.find(({ id }) => id === selectedId);
  const portfolio = data?.portfolio;
  const month = data ? new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${data.month}-01T00:00:00Z`)) : null;

  return (
    <main className="shell">
      <header className="topbar"><div className="brand"><span className="brand-mark" aria-hidden="true">M</span><span>MERCHANT INTELLIGENCE</span></div><HealthIndicator /></header>
      <section className="dashboard-heading" aria-labelledby="project-title">
        <div><p className="eyebrow">MERCHANT PROFITABILITY INTELLIGENCE</p><h1 id="project-title">Portfolio overview</h1><p className="subtitle">Fee revenue, attributable costs, and contribution at a glance.</p></div>
        <div className="report-meta"><span className="demo-label">Synthetic demo data</span><span>{month ? `Reporting month: ${month}` : 'Reporting month loads from the API'}</span></div>
      </section>
      <p className="data-note">Fictional merchants only. GMV is processed payment volume, not the payment company's revenue. All amounts are INR.</p>
      <CsvImport onImported={async () => {
        setQuery(''); setStatus('all'); setSelectedId(null);
        const controller = active.current; active.current = null; controller?.abort();
        await load();
      }} />
      {loading && <div className="state-panel" role="status">Loading merchant results and portfolio totals...</div>}
      {error && <div className="state-panel error" role="alert"><h2>Dashboard could not load</h2><p>{error}</p><button onClick={load}>Retry dashboard</button></div>}
      {data && <>
        <div className="section-heading"><h2>Portfolio-wide summary</h2><span>{count(portfolio.merchantCount)} merchants · unaffected by table filters</span></div>
        <section className="summary-grid" aria-label="Portfolio-wide totals">
          <article className="summary-card"><h3>Fee revenue</h3><p className="metric">{money(portfolio.feeRevenuePaise)}</p><span>Revenue earned by the payment company</span></article>
          <article className="summary-card"><h3>Attributable costs</h3><p className="metric">{money(portfolio.totalAttributableCostPaise)}</p><span>Five mutually exclusive cost categories</span></article>
          <article className={`summary-card ${portfolio.contributionPaise < 0 ? 'negative' : 'positive'}`}><h3>Contribution</h3><p className="metric">{money(portfolio.contributionPaise)}</p><span>Portfolio margin: {margin(portfolio.contributionMarginPercent)}</span></article>
          <article className="summary-card"><h3>Loss-making merchants</h3><p className="metric">{count(portfolio.lossMakingMerchantCount)}<small> / {count(portfolio.merchantCount)}</small></p><span>Costs exceed fee revenue</span></article>
        </section>
        <section className="table-panel" aria-labelledby="merchants-heading">
          <button className="quiet export-button" onClick={() => exportResults(visible, data.month)}>Export filtered results CSV</button>
          <div className="table-heading"><div><h2 id="merchants-heading">Merchant results</h2><p>Select a merchant name to inspect its costs.</p></div><button className="quiet" onClick={load}>Refresh data</button></div>
          <div className="filters"><label>Search merchant<input type="search" placeholder="Search merchants" value={query} onChange={(event) => { setQuery(event.target.value); setSelectedId(null); }} /></label><label>Profitability status<select value={status} onChange={(event) => { setStatus(event.target.value); setSelectedId(null); }}><option value="all">All statuses</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><span className="result-count" role="status">Showing {visible.length} of {merchants.length}</span></div>
          <div className="table-scroll"><table><caption className="sr-only">Synthetic merchant profitability for {month}. Monetary amounts in INR. Margin is N/A when fee revenue is zero.</caption><thead><tr><th scope="col">Merchant / category</th><th scope="col">GMV</th><th scope="col">Fee revenue</th><th scope="col">Cost</th><th scope="col">Contribution</th><th scope="col">Margin</th><th scope="col">Status</th></tr></thead><tbody>
            {visible.map((merchant) => <tr key={merchant.id} className={selectedId === merchant.id ? 'selected-row' : ''}><th scope="row"><button id={`merchant-${merchant.id}`} className="merchant-button" aria-expanded={selectedId === merchant.id} aria-controls={selectedId === merchant.id ? 'merchant-detail' : undefined} onClick={() => setSelectedId(selectedId === merchant.id ? null : merchant.id)}>{merchant.name}</button><span className="category">{merchant.category}</span></th><td>{money(merchant.gmvPaise)}</td><td>{money(merchant.feeRevenuePaise)}</td><td>{money(merchant.totalAttributableCostPaise)}</td><td className={merchant.contributionPaise < 0 ? 'negative' : merchant.contributionPaise > 0 ? 'positive' : ''}>{money(merchant.contributionPaise)}</td><td>{margin(merchant.contributionMarginPercent)}</td><td><span className={`status-badge ${merchant.status}`}>{statusLabels[merchant.status]}</span></td></tr>)}
          </tbody></table></div>
          {visible.length === 0 && <div className="empty-state" role="status"><h3>{merchants.length ? 'No merchants match these filters' : 'No merchants in this reporting month'}</h3><p>{merchants.length ? 'Try a different name or profitability status.' : 'The backend returned an empty merchant dataset.'}</p>{merchants.length > 0 && <button className="quiet" onClick={() => { setQuery(''); setStatus('all'); }}>Clear filters</button>}</div>}
        </section>
        {selected && <MerchantDetails key={selected.id} merchant={selected} month={month} onClose={() => { setSelectedId(null); document.getElementById(`merchant-${selected.id}`)?.focus(); }} /> }
      </>}
      <footer>Monthly merchant aggregates · Contribution excludes unallocated company overhead · Stored in PostgreSQL</footer>
    </main>
  );
}
