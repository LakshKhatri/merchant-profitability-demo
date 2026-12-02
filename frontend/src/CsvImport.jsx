import { useEffect, useState } from 'react';

export default function CsvImport({ onImported }) {
  const [file, setFile] = useState(null), [csv, setCsv] = useState('');
  const [preview, setPreview] = useState(null), [busy, setBusy] = useState(false);
  const [error, setError] = useState(''), [message, setMessage] = useState('');
  const [importEnabled, setImportEnabled] = useState(null);
  const [policyError, setPolicyError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    let mounted = true;
    fetch('/api/config', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Policy unavailable');
        const data = await response.json();
        if (typeof data.csvImportEnabled !== 'boolean') throw new Error('Invalid policy');
        if (mounted) setImportEnabled(data.csvImportEnabled);
      })
      .catch(() => { if (mounted) setPolicyError(true); })
      .finally(() => clearTimeout(timer));
    return () => { mounted = false; clearTimeout(timer); controller.abort(); };
  }, []);
  async function submit(action) {
    if (action === 'import' && importEnabled !== true) return;
    setBusy(true); setError(''); setMessage('');
    try {
      let text = csv;
      if (action === 'preview') {
        setPreview(null);
        if (!file || file.size > 1000000) throw new Error('Choose a UTF-8 CSV file of at most 1,000,000 bytes.');
        text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
        setCsv(text);
      }
      const response = await fetch(`/api/csv/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csv: text, previewToken: preview?.previewToken }), signal: AbortSignal.timeout(20000) });
      const data = await response.json();
      if (!response.ok) { setPreview(data.preview ?? null); throw new Error(data.error || 'CSV request failed.'); }
      if (action === 'preview') setPreview(data);
      else {
        setPreview(null); setMessage(`Imported ${data.importedRows} row(s). Dashboard refreshed. Filters cleared.`);
        await onImported();
      }
    } catch (error) {
      setError(`${error.message}${action === 'import' ? ' Preview again before retrying; an interrupted response may already have committed.' : ''}`);
    } finally { setBusy(false); }
  }
  return <section className="csv-panel" aria-labelledby="csv-title">
    <h2 id="csv-title">Import merchant CSV</h2>
    {importEnabled === false && <p role="status">Saving CSV imports is disabled on this shared demo. You can download the template and preview validation without changing the portfolio.</p>}
    {policyError && <p role="status">Import availability could not be checked. Saving is disabled; refresh the page to retry.</p>}
    <p>October 2026 synthetic monthly aggregates. All money fields use integer paise (100 paise = ₹1). Up to 5,000 rows / 1 MB. Existing records are never overwritten.</p>
    <p><a href="/api/csv/template" download>Download CSV template</a> — includes one valid example. Use a new merchant ID for each new merchant.</p>
    <div className="simulation-controls"><label>CSV file<input type="file" accept=".csv,text/csv" disabled={busy} onChange={(event) => { setFile(event.target.files[0] ?? null); setCsv(''); setPreview(null); setError(''); setMessage(''); }} /></label>
      <button disabled={!file || busy} onClick={() => submit('preview')}>Preview CSV</button>
      <button disabled={importEnabled !== true || busy || !preview?.previewToken || preview.errors.length > 0} onClick={() => submit('import')}>Confirm import</button></div>
    {busy && <p role="status">Processing CSV...</p>}
    {error && <p role="alert" className="error">{error}</p>}
    {message && <p role="status">{message}</p>}
    {preview && <div className="csv-preview">
      <p role="status">{preview.validRows} valid of {preview.totalRows} rows. {preview.errors.length ? 'Resolve all errors and preview again; nothing will be saved.' : importEnabled === true ? 'Review the values below, then confirm import.' : 'Preview only; saving is disabled.'}</p>
      {preview.errors.length > 0 && <ul>{preview.errors.map((issue, i) => <li key={i}>CSV row {issue.row} · {issue.field}: {issue.reason}</li>)}</ul>}
      <div className="table-scroll"><table><caption>CSV input preview (money in paise)</caption><thead><tr><th>CSV row</th>{Object.keys(preview.rows[0]?.merchant ?? {}).map((field) => <th key={field}>{field}</th>)}</tr></thead><tbody>
        {preview.rows.map(({ row, merchant }) => <tr key={row}><th>{row}</th>{Object.entries(merchant).map(([field, value]) => <td key={field}>{String(value ?? '')}</td>)}</tr>)}
      </tbody></table></div>
    </div>}
  </section>;
}
