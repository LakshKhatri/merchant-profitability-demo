import { calculateMerchant, COST_FIELDS } from './profitability.js';
import { REPORTING_MONTH } from '../reporting.js';

export const CSV_FIELDS = ['id', 'name', 'category', 'reportingMonth', 'gmvPaise', 'transactionCount', 'feeRevenuePaise', ...COST_FIELDS];
export class CsvError extends Error {
  constructor(message, status = 400, preview) { super(message); this.status = status; this.preview = preview; }
}

// Strict RFC-style CSV: doubled quotes, embedded newlines, CRLF/LF and UTF-8 BOM.
export function parseCsv(text) {
  if (typeof text !== 'string' || !text.length) throw new CsvError('Choose a non-empty UTF-8 CSV file.');
  text = text.replace(/^\uFEFF/, '');
  const rows = []; let cells = [], value = '', quoted = false, closed = false, line = 1, start = 1;
  const cell = () => { cells.push(value); value = ''; closed = false; };
  const row = () => { cell(); rows.push({ line: start, cells }); cells = []; start = line + 1; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\0') throw new CsvError(`CSV row ${line}: NUL characters are not allowed.`);
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { value += '"'; i++; } else { quoted = false; closed = true; } }
      else { value += c; if (c === '\n') line++; }
    } else if (c === ',') cell();
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row(); line++; }
    else if (c === '"' && !value && !closed) quoted = true;
    else { if (closed || c === '"') throw new CsvError(`CSV row ${line}: unexpected character or quote.`); value += c; }
  }
  if (quoted) throw new CsvError(`CSV row ${start}: unclosed quoted field.`);
  if (value || cells.length || closed) { cell(); rows.push({ line: start, cells }); }
  return rows;
}

export function validateCsv(text) {
  let parsed;
  try { parsed = parseCsv(text); } catch (error) { return { rows: [], errors: [{ row: 1, field: 'CSV', reason: error.message }], validRows: 0, totalRows: 0 }; }
  const errors = [], rows = [];
  const add = (row, field, reason) => errors.push({ row, field, reason });
  const headers = parsed.shift()?.cells ?? [];
  for (const field of CSV_FIELDS) if (!headers.includes(field)) add(1, field, 'Missing required header.');
  for (const field of headers) {
    if (!CSV_FIELDS.includes(field)) add(1, field, 'Unknown header.');
    if (headers.indexOf(field) !== headers.lastIndexOf(field) && !errors.some((e) => e.field === field)) add(1, field, 'Duplicate header.');
  }
  if (errors.length) return { rows, errors, validRows: 0, totalRows: parsed.length };
  if (!parsed.length) add(1, 'CSV', 'At least one data row is required.');
  if (parsed.length > 5000) add(1, 'CSV', 'Maximum 5,000 data rows.');
  const seen = new Map();
  for (const { line, cells } of parsed) {
    const merchant = Object.fromEntries(headers.map((field, i) => [field, cells[i]]));
    const before = errors.length;
    if (cells.length !== headers.length) add(line, 'CSV', `Expected ${headers.length} fields; received ${cells.length}.`);
    for (const field of CSV_FIELDS) {
      const value = merchant[field];
      if (typeof value !== 'string' || !value.trim()) { add(line, field, 'Required value.'); continue; }
      if (['id', 'name', 'category'].includes(field)) {
        if (value !== value.trim()) add(line, field, 'Remove leading/trailing whitespace.');
        if (field === 'id' && value.length > 64) add(line, field, 'Maximum 64 characters (simulator ID limit).');
      } else if (field === 'reportingMonth') {
        if (!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(value) || value.startsWith('0000')) add(line, field, 'Use YYYY-MM, year 0001–9999.');
        else if (value !== REPORTING_MONTH) add(line, field, `This dashboard supports ${REPORTING_MONTH} only.`);
      } else if (!/^(0|[1-9][0-9]*)$/.test(value) || BigInt(value) > BigInt(Number.MAX_SAFE_INTEGER)) add(line, field, 'Use integer paise/count from 0 to 9007199254740991; no signs, decimals, separators or exponents.');
      else merchant[field] = Number(value);
    }
    const key = JSON.stringify([merchant.id, merchant.reportingMonth]);
    if (seen.has(key)) {
      add(line, 'id/reportingMonth', `Duplicate record; first appears at CSV row ${seen.get(key)}.`);
      if (!errors.some((e) => e.row === seen.get(key) && e.field === 'id/reportingMonth')) add(seen.get(key), 'id/reportingMonth', `Duplicate record also appears at CSV row ${line}.`);
    } else seen.set(key, line);
    if (before === errors.length) {
      try { calculateMerchant(merchant); } catch (error) { add(line, 'costs', error.message); }
    }
    rows.push({ row: line, merchant });
  }
  return { rows, errors, totalRows: rows.length, validRows: rows.filter(({ row }) => !errors.some((e) => e.row === row || e.row === 1)).length };
}

export const CSV_TEMPLATE = `${CSV_FIELDS.join(',')}\r\nCSV_DEMO_001,"CSV Demo, Grocery",Grocery,${REPORTING_MONTH},100000,10,2500,1000,100,100,0,300\r\n`;
