import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:net';
import { createDatabase, DatabaseUnavailableError } from '../src/db/database.js';
import { migrate } from '../src/db/migrate.js';
import { seed } from '../src/db/seed.js';
import { createMerchantRepository } from '../src/repositories/merchantRepository.js';
import { calculatePortfolio, calculateMerchant } from '../src/domain/profitability.js';
import { simulatePricing } from '../src/domain/pricing.js';
import { sampleMerchants } from '../src/data/sampleMerchants.js';
import { createApp } from '../src/app.js';
import { CSV_TEMPLATE } from '../src/domain/csv.js';
import { prepareDemo } from '../src/db/prepareDemo.js';

async function withServer(app, run) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try { await run(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise((resolve) => server.close(resolve)); }
}

test('real PostgreSQL integration; only a fresh random test schema may be changed', async (t) => {
  const schema = `mpi_test_${randomUUID().replaceAll('-', '')}`;
  assert.match(schema, /^mpi_test_[a-f0-9]{32}$/);
  assert.notEqual(schema, 'merchant_app');
  const db = createDatabase({ schema });
  const s = db.identifier;
  const repository = createMerchantRepository(db);
  let created = false;
  try {
    assert.equal((await db.query('SELECT to_regnamespace($1) AS schema', [schema])).rows[0].schema, null, 'refuse reuse of an existing schema');
    await t.test('migrations are transactional, versioned, repeatable and checksum protected', async () => {
      assert.deepEqual(await migrate(db), ['001_initial.sql']);
      created = true;
      assert.deepEqual(await migrate(db), []);
      const previous = (await db.query(`SELECT checksum FROM ${s}.schema_migrations`)).rows[0].checksum;
      await db.query(`UPDATE ${s}.schema_migrations SET checksum=$1`, ['modified-test-checksum']);
      await assert.rejects(migrate(db), /checksum changed/);
      await db.query(`UPDATE ${s}.schema_migrations SET checksum=$1`, [previous]);
      assert.equal((await db.query(`SELECT count(*)::text AS count FROM ${s}.schema_migrations`)).rows[0].count, '1');
    });
    await t.test('seed inserts 12 merchants/months once and exact stored totals match expected values', async () => {
      assert.deepEqual(await seed(db), { merchantsInserted: 12, aggregatesInserted: 12 });
      assert.deepEqual(await seed(db), { merchantsInserted: 0, aggregatesInserted: 0 });
      const merchants = await repository.listMerchants();
      assert.equal(merchants.length, 12);
      assert.deepEqual(merchants, sampleMerchants);
      const totals = calculatePortfolio(merchants);
      assert.equal(totals.feeRevenuePaise, 15400000);
      assert.equal(totals.totalAttributableCostPaise, 12890000);
      assert.equal(totals.contributionPaise, 2510000);
      assert.equal(totals.lossMakingMerchantCount, 5);
      const amber = await repository.findMerchant('M002');
      assert.equal(calculateMerchant(amber).contributionPaise, -55000);
      assert.equal(simulatePricing(amber, '2.0809').scenario.contributionPaise, 12);
      assert.equal(await repository.findMerchant("M002' OR '1'='1"), null, 'ID remains a parameter, not SQL');
      await repository.checkReady();
    });
    await t.test('demo preparation is repeatable, validates the full stored fixture and preserves unexpected records', async () => {
      await prepareDemo(db);
      await prepareDemo(db);
      await db.query(`UPDATE ${s}.merchants SET name=$1 WHERE id=$2`, ['Preserved demo edit', 'M001']);
      await assert.rejects(prepareDemo(db), /differ from the original portfolio/);
      assert.equal((await repository.findMerchant('M001')).name, 'Preserved demo edit');
      await db.query(`UPDATE ${s}.merchants SET name=$1 WHERE id=$2`, [sampleMerchants[0].name, 'M001']);
    });
    await t.test('database constraints reject duplicate keys, missing, negative, unsafe and fractional values, bad dates and orphan merchants', async () => {
      const insert = `INSERT INTO ${s}.merchant_monthly_aggregates
        (merchant_id,reporting_month,gmv_paise,transaction_count,fee_revenue_paise,processing_costs_paise,refund_handling_costs_paise,chargeback_handling_costs_paise,fraud_losses_paise,support_costs_paise)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`;
      const values = ['M001', '2026-11-01', '100', '1', '10', '1', '1', '1', '1', '1'];
      for (const [index, invalid] of [[2, '-1'], [2, '9007199254740992'], [2, '1.5'], [4, null], [3, '-1'], [1, '2026-11-02'], [0, 'NO_SUCH_MERCHANT'], [5, '-1'], [6, '-1'], [7, '-1'], [8, '-1'], [9, '-1']]) {
        const changed = [...values]; changed[index] = invalid;
        await assert.rejects(db.query(insert, changed));
      }
      const overflow = [...values]; overflow[5] = '9007199254740991';
      await assert.rejects(db.query(insert, overflow), (error) => error.code === '23514');
      const duplicate = [...values]; duplicate[1] = '2026-10-01';
      await assert.rejects(db.query(insert, duplicate), (error) => error.code === '23505');
      assert.equal((await repository.listMerchants()).length, 12);
    });
    await t.test('seed preserves changed merchant names and monthly amounts', async () => {
      await db.query(`UPDATE ${s}.merchants SET name=$1 WHERE id=$2`, ['Edited test name', 'M001']);
      await db.query(`UPDATE ${s}.merchant_monthly_aggregates SET fee_revenue_paise=fee_revenue_paise+1 WHERE merchant_id=$1 AND reporting_month=$2`, ['M001', '2026-10-01']);
      await seed(db);
      const merchant = await repository.findMerchant('M001');
      assert.equal(merchant.name, 'Edited test name');
      assert.equal(merchant.feeRevenuePaise, 2500001);
    });
    await t.test('seed rolls back the entire transaction on a mid-seed SQL failure', async () => {
      await db.query(`CREATE FUNCTION ${s}.reject_test_seed() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.merchant_id='ROLLBACK_B' THEN RAISE EXCEPTION 'Deliberate test failure'; END IF; RETURN NEW; END $$`);
      await db.query(`CREATE TRIGGER fail_seed BEFORE INSERT ON ${s}.merchant_monthly_aggregates FOR EACH ROW EXECUTE FUNCTION ${s}.reject_test_seed()`);
      try {
        await assert.rejects(seed(db, [{ ...sampleMerchants[0], id: 'ROLLBACK_A' }, { ...sampleMerchants[1], id: 'ROLLBACK_B' }]));
        assert.equal((await db.query(`SELECT count(*)::text AS count FROM ${s}.merchants WHERE id IN ($1,$2)`, ['ROLLBACK_A', 'ROLLBACK_B'])).rows[0].count, '0');
      } finally {
        await db.query(`DROP TRIGGER fail_seed ON ${s}.merchant_monthly_aggregates`);
        await db.query(`DROP FUNCTION ${s}.reject_test_seed()`);
      }
    });
    await t.test('database-backed API reads changed stored values and simulations do not write them', async () => {
      await withServer(createApp({ repository }), async (base) => {
        const before = await repository.listMerchants();
        const list = await (await fetch(`${base}/api/merchants`)).json();
        assert.equal(list.storage, 'postgresql');
        assert.equal(list.merchants[0].name, 'Edited test name');
        assert.equal((await fetch(`${base}/api/ready`)).status, 200);
        const response = await fetch(`${base}/api/pricing/simulate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ merchantId: 'M002', proposedFeeRatePercent: '2.0809', processingCostsPaise: 0 }) });
        assert.equal(response.status, 200);
        assert.equal((await response.json()).scenario.contributionPaise, 12);
        assert.deepEqual(await repository.listMerchants(), before);
      });
    });
    await t.test('CSV preview, atomic import, conflicts, stale previews, concurrent repeat and rollback', async () => {
      const before = await repository.listMerchants();
      assert.equal((await repository.previewCsv(CSV_TEMPLATE)).validRows, 1);
      assert.equal((await repository.previewCsv(CSV_TEMPLATE.replace('100000,10', '-1,10'))).validRows, 0);
      await assert.rejects(repository.importCsv(CSV_TEMPLATE.replace('100000,10', '-1,10')));
      assert.deepEqual(await repository.listMerchants(), before);
      const outcomes = await Promise.allSettled([repository.importCsv(CSV_TEMPLATE), repository.importCsv(CSV_TEMPLATE)]);
      assert.equal(outcomes.filter((o) => o.status === 'fulfilled').length, 1);
      assert.equal((await repository.previewCsv(CSV_TEMPLATE)).errors[0].field, 'id/reportingMonth');
      assert.equal((await repository.listMerchants()).length, before.length + 1);
      await withServer(createApp({ repository }), async (base) => {
        const post = (action, body) => fetch(`${base}/api/csv/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const csv = CSV_TEMPLATE.replaceAll('CSV_DEMO_001', 'CSV_STALE');
        const preview = await (await post('preview', { csv })).json();
        await repository.importCsv(csv);
        const response = await post('import', { csv, previewToken: preview.previewToken });
        assert.equal(response.status, 409);
        assert.match((await response.json()).preview.errors[0].reason, /already exists/);
      });
      await db.query(`INSERT INTO ${s}.merchants(id,name,category) VALUES ('CSV_METADATA','Existing','Other')`);
      assert.match((await repository.previewCsv(CSV_TEMPLATE.replaceAll('CSV_DEMO_001', 'CSV_METADATA'))).errors[0].reason, /metadata/);
      await db.query(`CREATE FUNCTION ${s}.reject_csv() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.merchant_id='CSV_FAIL' THEN RAISE EXCEPTION 'Deliberate test failure'; END IF; RETURN NEW; END $$`);
      await db.query(`CREATE TRIGGER fail_csv BEFORE INSERT ON ${s}.merchant_monthly_aggregates FOR EACH ROW EXECUTE FUNCTION ${s}.reject_csv()`);
      try {
        const csv = CSV_TEMPLATE.replaceAll('CSV_DEMO_001', 'CSV_ROLLBACK') + CSV_TEMPLATE.split('\r\n')[1].replaceAll('CSV_DEMO_001', 'CSV_FAIL') + '\r\n';
        await assert.rejects(repository.importCsv(csv));
        assert.equal((await db.query(`SELECT count(*)::int AS n FROM ${s}.merchants WHERE id IN ('CSV_ROLLBACK','CSV_FAIL')`)).rows[0].n, 0);
        assert.deepEqual((await repository.listMerchants()).filter((m) => !m.id.startsWith('CSV_')), before);
      } finally {
        await db.query(`DROP TRIGGER fail_csv ON ${s}.merchant_monthly_aggregates`);
        await db.query(`DROP FUNCTION ${s}.reject_csv()`);
      }
    });
    await t.test('records survive pool closure and a fresh connection', async () => {
      const second = createDatabase({ schema });
      try { assert.equal((await createMerchantRepository(second).findMerchant('M001')).feeRevenuePaise, 2500001); }
      finally { await second.close(); }
    });
    await t.test('a real refused database connection yields readiness/data 503 while liveness remains 200', async () => {
      const portProbe = createServer();
      await new Promise((resolve) => portProbe.listen(0, '127.0.0.1', resolve));
      const port = portProbe.address().port;
      await new Promise((resolve) => portProbe.close(resolve));
      const unavailable = createDatabase({ env: { ...process.env, DB_HOST: '127.0.0.1', DB_PORT: String(port) }, schema });
      try {
        await withServer(createApp({ repository: createMerchantRepository(unavailable) }), async (base) => {
          assert.equal((await fetch(`${base}/api/health`)).status, 200);
          for (const endpoint of ['ready', 'merchants', 'portfolio']) assert.equal((await fetch(`${base}/api/${endpoint}`)).status, 503);
        });
      } finally { await unavailable.close(); }
    });
    await t.test('missing migrated tables report not ready without silently using synthetic arrays', async () => {
      const missingSchema = `mpi_test_${randomUUID().replaceAll('-', '')}`;
      const missing = createDatabase({ schema: missingSchema });
      try { await assert.rejects(createMerchantRepository(missing).listMerchants(), DatabaseUnavailableError); }
      finally { await missing.close(); }
    });
  } finally {
    if (created) {
      // Only this run's fresh random schema may be removed; never a configured/application schema.
      assert.match(schema, /^mpi_test_[a-f0-9]{32}$/);
      const owner = (await db.query('SELECT pg_get_userbyid(nspowner) AS owner FROM pg_namespace WHERE nspname=$1', [schema])).rows[0]?.owner;
      assert.equal(owner, 'merchant_intelligence_app');
      await db.query(`DROP SCHEMA ${s} CASCADE`);
    }
    await db.close();
  }
});
