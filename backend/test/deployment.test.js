import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';
import { CSV_TEMPLATE, validateCsv } from '../src/domain/csv.js';
import { databaseConfig, DatabaseUnavailableError } from '../src/db/database.js';

test('production blocks CSV saves before parsing or repository writes; preview remains read-only', async () => {
  let writes = 0;
  const repository = {
    previewCsv: async (csv) => validateCsv(csv),
    importCsv: async () => { writes++; },
  };
  const server = createApp({ repository, env: { NODE_ENV: 'production' } }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.deepEqual(await (await fetch(base + '/api/config')).json(), { csvImportEnabled: false });
    for (const body of [JSON.stringify({ csv: CSV_TEMPLATE, previewToken: 'forged' }), '{invalid json']) {
      const response = await fetch(base + '/api/csv/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      assert.equal(response.status, 403);
      assert.equal((await response.json()).code, 'IMPORT_DISABLED');
      assert.equal(response.headers.get('cache-control'), 'no-store');
    }
    const preview = await (await fetch(base + '/api/csv/preview', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csv: CSV_TEMPLATE }),
    })).json();
    assert.equal(preview.validRows, 1);
    assert.equal(preview.previewToken, null);
    assert.equal(writes, 0);
    assert.equal(await (await fetch(base + '/api/csv/template')).text(), CSV_TEMPLATE);
  } finally { await new Promise((resolve) => server.close(resolve)); }
});

test('production serves HTML and assets at the API origin without turning API 404s into HTML', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'mpi-static-'));
  let server;
  try {
    await writeFile(join(folder, 'index.html'), '<!doctype html><title>Demo test</title>');
    await writeFile(join(folder, 'app.js'), 'console.log("demo")');
    await writeFile(join(folder, '.env'), 'SHOULD_NOT_BE_SERVED');
    server = createApp({ staticDirectory: folder, env: { NODE_ENV: 'production' } }).listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    const html = await fetch(base);
    assert.match(await html.text(), /Demo test/);
    assert.equal(html.headers.get('cache-control'), 'no-store');
    assert.equal((await fetch(base + '/app.js')).status, 200);
    assert.equal((await fetch(base + '/.env')).status, 404);
    assert.equal((await fetch(base + '/missing.js')).status, 404);
    const api = await fetch(base + '/api/missing');
    assert.equal(api.status, 404);
    assert.deepEqual(await api.json(), { error: 'API endpoint not found.' });
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    assert.ok(resolve(folder).startsWith(resolve(tmpdir()) + sep) && folder.includes('mpi-static-'));
    await rm(folder, { recursive: true });
  }
});

test('hosted settings require the separate demo database, remote Render host and explicit TLS', () => {
  const hosted = { DB_MODE: 'hosted-demo', DB_HOST: 'dpg-demo-a', DB_NAME: 'merchant_intelligence_demo', DB_USER: 'merchant_intelligence_demo', DB_PASSWORD: 'test-only', DB_SSL: 'render-internal', NODE_ENV: 'production' };
  assert.deepEqual(databaseConfig(hosted).ssl, { rejectUnauthorized: false });
  assert.equal(databaseConfig(hosted).database, 'merchant_intelligence_demo');
  const external = { ...hosted, DB_HOST: 'dpg-demo-a.singapore-postgres.render.com', DB_SSL: 'verify-full' };
  assert.deepEqual(databaseConfig(external).ssl, { rejectUnauthorized: true });
  for (const change of [
    { DB_HOST: '127.0.0.1' }, { DB_HOST: 'localhost' }, { DB_HOST: 'other.example.com' },
    { DB_NAME: 'merchant_intelligence' }, { DB_USER: 'postgres' }, { DB_SSL: '' },
    { DB_HOST: external.DB_HOST, DB_SSL: 'render-internal' }, { DB_MODE: 'typo' },
  ]) assert.throws(() => databaseConfig({ ...hosted, ...change }), DatabaseUnavailableError);
  assert.throws(() => databaseConfig({ NODE_ENV: 'production', DB_PASSWORD: 'test-only' }), DatabaseUnavailableError);
});

test('production launch and demo preparation refuse local database settings before connecting', () => {
  for (const script of ['../src/server.js', '../scripts/prepare-demo.js']) {
    const child = spawnSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url))], {
      env: { ...process.env, NODE_ENV: 'production', DB_MODE: 'local', DB_PASSWORD: 'test-canary-do-not-print' },
      encoding: 'utf8', timeout: 10000,
    });
    assert.equal(child.status, 1);
    assert.doesNotMatch(child.stdout + child.stderr, /test-canary-do-not-print/);
    assert.match(child.stderr, /Production requires|Hosted demo preparation failed/);
  }
});
