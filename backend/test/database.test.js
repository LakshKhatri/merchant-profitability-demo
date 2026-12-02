import test from 'node:test';
import assert from 'node:assert/strict';
import { safeDatabaseInteger } from '../src/repositories/merchantRepository.js';
import { createDatabase, databaseConfig, schemaIdentifier, DatabaseUnavailableError } from '../src/db/database.js';

test('database integers are converted only after exact range and integer validation', () => {
  assert.equal(safeDatabaseInteger('0'), 0);
  assert.equal(safeDatabaseInteger('9007199254740991'), Number.MAX_SAFE_INTEGER);
  for (const value of ['9007199254740992', '-1', '1.5', '1e3', '', null, undefined, 123]) assert.throws(() => safeDatabaseInteger(value), RangeError);
});

test('pool configuration rejects administrator/unrelated database use and missing credentials', () => {
  const valid = { DB_PASSWORD: 'unit-test-only', DB_NAME: 'merchant_intelligence', DB_USER: 'merchant_intelligence_app' };
  assert.equal(databaseConfig(valid).user, 'merchant_intelligence_app');
  for (const env of [{}, { ...valid, DB_NAME: 'postgres' }, { ...valid, DB_USER: 'postgres' }, { ...valid, DB_PORT: 'no' }, { ...valid, DB_PORT: '65536' }]) assert.throws(() => databaseConfig(env), DatabaseUnavailableError);
  assert.throws(() => schemaIdentifier('public'), /Unsupported/);
  assert.throws(() => schemaIdentifier('merchant_app; DROP DATABASE postgres'), /Unsupported/);
});

test('closed pool cannot silently reopen', async () => {
  const connection = createDatabase({ env: {} });
  await connection.close();
  await assert.rejects(connection.query('SELECT 1'), DatabaseUnavailableError);
});
