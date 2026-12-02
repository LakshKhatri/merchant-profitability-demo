import { database, DatabaseUnavailableError } from '../db/database.js';
import { calculateMerchant, calculatePortfolio } from '../domain/profitability.js';
import { validateCsv, CsvError } from '../domain/csv.js';
import { REPORTING_MONTH } from '../reporting.js';

export function safeDatabaseInteger(value) {
  if (typeof value !== 'string' || !/^(0|[1-9][0-9]*)$/.test(value)) throw new RangeError('Database integer is invalid.');
  const integer = BigInt(value);
  if (integer > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Database integer exceeds safe precision.');
  return Number(integer);
}
const integerColumns = {
  gmvPaise: 'gmv_paise', transactionCount: 'transaction_count', feeRevenuePaise: 'fee_revenue_paise',
  processingCostsPaise: 'processing_costs_paise', refundHandlingCostsPaise: 'refund_handling_costs_paise',
  chargebackHandlingCostsPaise: 'chargeback_handling_costs_paise', fraudLossesPaise: 'fraud_losses_paise', supportCostsPaise: 'support_costs_paise',
};
export function createMerchantRepository(connection, reportingMonth = REPORTING_MONTH) {
  const schema = connection.identifier;
  const select = `SELECT m.id, m.name, m.category, to_char(a.reporting_month,'YYYY-MM') AS "reportingMonth",
    ${Object.entries(integerColumns).map(([field, column]) => `a.${column}::text AS "${field}"`).join(', ')}
    FROM ${schema}.merchants m JOIN ${schema}.merchant_monthly_aggregates a ON a.merchant_id=m.id`;
  async function read(where, values) {
    try {
      const { rows } = await connection.query(`${select} WHERE ${where} ORDER BY m.id`, values);
      return rows.map((row) => {
        const merchant = { ...row };
        for (const field of Object.keys(integerColumns)) merchant[field] = safeDatabaseInteger(row[field]);
        calculateMerchant(merchant);
        return merchant;
      });
    } catch { throw new DatabaseUnavailableError(); }
  }
  async function review(client, csv) {
    const preview = validateCsv(csv);
    if (!preview.rows.length) return preview;
    const existing = await client.query(`SELECT m.id, m.name, m.category,
      EXISTS (SELECT 1 FROM ${schema}.merchant_monthly_aggregates a WHERE a.merchant_id=m.id AND a.reporting_month=$2::date) AS occupied
      FROM ${schema}.merchants m WHERE m.id=ANY($1::text[])`, [preview.rows.map(({ merchant }) => merchant.id ?? ''), `${reportingMonth}-01`]);
    for (const { row, merchant } of preview.rows) {
      const stored = existing.rows.find(({ id }) => id === merchant.id);
      if (stored?.occupied) preview.errors.push({ row, field: 'id/reportingMonth', reason: 'Stored record already exists; overwriting is prohibited.' });
      else if (stored && (stored.name !== merchant.name || stored.category !== merchant.category)) preview.errors.push({ row, field: 'name/category', reason: 'Merchant ID already has different stored metadata; overwriting is prohibited.' });
    }
    if (!preview.errors.length) {
      // Prevent valid individual rows from making the dashboard's portfolio overflow.
      const { rows: baseline } = await client.query(`${select} WHERE a.reporting_month=$1::date`, [`${reportingMonth}-01`]);
      for (const merchant of baseline) for (const field of Object.keys(integerColumns)) merchant[field] = safeDatabaseInteger(merchant[field]);
      try { calculatePortfolio([...baseline, ...preview.rows.map(({ merchant }) => merchant)]); }
      catch (error) { preview.errors.push({ row: 1, field: 'portfolio', reason: error.message }); }
    }
    preview.validRows = preview.rows.filter(({ row }) => !preview.errors.some((e) => e.row === row || e.row === 1)).length;
    return preview;
  }
  return {
    async previewCsv(csv) {
      try { return await connection.withClient((client) => review(client, csv)); }
      catch (error) { if (error instanceof CsvError) throw error; throw new DatabaseUnavailableError(); }
    },
    async importCsv(csv) {
      try {
        return await connection.withClient(async (client) => {
          await client.query('BEGIN');
          try {
            // Serializes imports with all other table writers, including seed/manual inserts.
            await client.query(`LOCK TABLE ${schema}.merchants, ${schema}.merchant_monthly_aggregates IN SHARE ROW EXCLUSIVE MODE`);
            const preview = await review(client, csv);
            if (preview.errors.length) throw new CsvError('Import rejected. Review the updated preview; no records were saved.', 409, preview);
            for (const { merchant } of preview.rows) {
              await client.query(`INSERT INTO ${schema}.merchants (id,name,category) VALUES ($1,$2,$3) ON CONFLICT (id) DO NOTHING`, [merchant.id, merchant.name, merchant.category]);
              await client.query(`INSERT INTO ${schema}.merchant_monthly_aggregates (merchant_id,reporting_month,${Object.values(integerColumns).join(',')}) VALUES (${Array.from({ length: 10 }, (_, i) => `$${i + 1}`).join(',')})`, [merchant.id, `${merchant.reportingMonth}-01`, ...Object.keys(integerColumns).map((field) => merchant[field])]);
            }
            await client.query('COMMIT');
            return { importedRows: preview.rows.length, reportingMonth };
          } catch (error) { await client.query('ROLLBACK'); throw error; }
        });
      } catch (error) { if (error instanceof CsvError) throw error; throw new DatabaseUnavailableError(); }
    },
    listMerchants: () => read('a.reporting_month=$1::date', [`${reportingMonth}-01`]),
    async findMerchant(id) { return (await read('a.reporting_month=$1::date AND m.id=$2', [`${reportingMonth}-01`, id]))[0] ?? null; },
    async checkReady() {
      try { await connection.query(`${select} LIMIT 0`); }
      catch { throw new DatabaseUnavailableError(); }
    },
  };
}
export const merchantRepository = createMerchantRepository(database);
