import test from 'node:test';
import assert from 'node:assert/strict';
import { CSV_TEMPLATE, CSV_FIELDS, validateCsv, parseCsv } from '../src/domain/csv.js';
import { createApp } from '../src/app.js';

test('CSV template and strict quoted CSV parsing including BOM, commas, escaped quotes and multiline values', () => {
  const result = validateCsv(CSV_TEMPLATE);
  assert.equal(result.validRows, 1); assert.deepEqual(result.errors, []);
  assert.equal(result.rows[0].merchant.name, 'CSV Demo, Grocery');
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"line\nnext","say ""yes"""\r\nx,y'), [
    { line: 1, cells: ['a', 'b'] }, { line: 2, cells: ['line\nnext', 'say "yes"'] }, { line: 4, cells: ['x', 'y'] },
  ]);
  for (const csv of ['a\n"unfinished', 'a\n"closed"bad', 'a\nb"c', 'a\n\0']) assert.throws(() => parseCsv(csv));
});

test('CSV rejects invalid headers, missing fields, unsafe/fractional/signed numbers, dates, cost overflow and duplicate identities', () => {
  for (const value of ['', '-1', '1.5', '1e3', '1,000', '9007199254740992', '+1', ' 1', '01']) {
    const csv = CSV_TEMPLATE.replace('100000,10', `"${value}",10`);
    assert.ok(validateCsv(csv).errors.some((e) => e.row === 2 && e.field === 'gmvPaise'), value);
  }
  for (const month of ['0000-10', '2026-13', '2026-11', '2026-10-01']) assert.ok(validateCsv(CSV_TEMPLATE.replace('2026-10', month)).errors.some((e) => e.field === 'reportingMonth'));
  for (const csv of [CSV_TEMPLATE.replace('id,', 'unknown,'), CSV_TEMPLATE.replace('id,name', 'id,id'), CSV_FIELDS.join(','), CSV_TEMPLATE.replace(',1000,100,', ',9007199254740991,100,')]) assert.ok(validateCsv(csv).errors.length);
  const repeated = CSV_TEMPLATE + CSV_TEMPLATE.split('\r\n')[1] + '\r\n';
  const result = validateCsv(repeated);
  assert.equal(result.validRows, 0);
  assert.deepEqual(result.errors.map((e) => e.row).sort(), [2, 3]);
});

test('CSV API requires successful preview of exact file and sends template as attachment', async () => {
  let imports = 0;
  const repository = { previewCsv: async (csv) => validateCsv(csv), importCsv: async () => { imports++; return { importedRows: 1 }; } };
  const server = createApp({ repository }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (action, body) => fetch(`${base}/api/csv/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  try {
    const template = await fetch(`${base}/api/csv/template`);
    assert.match(template.headers.get('content-disposition'), /attachment/); assert.equal(await template.text(), CSV_TEMPLATE);
    assert.equal((await post('import', { csv: CSV_TEMPLATE })).status, 400);
    const preview = await (await post('preview', { csv: CSV_TEMPLATE })).json();
    assert.equal((await post('import', { csv: CSV_TEMPLATE + '\r\n', previewToken: preview.previewToken })).status, 400);
    assert.equal((await post('import', { csv: CSV_TEMPLATE, previewToken: preview.previewToken })).status, 200);
    assert.equal(imports, 1);
    assert.equal((await (await post('preview', { csv: 'bad' })).json()).previewToken, null);
    assert.equal((await post('preview', { csv: 'x'.repeat(1000001) })).status, 400);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});
