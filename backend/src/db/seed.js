import { sampleMerchants } from '../data/sampleMerchants.js';
import { calculatePortfolio } from '../domain/profitability.js';

export async function seed(database, merchants = sampleMerchants) {
  calculatePortfolio(merchants);
  return database.withClient(async (client) => {
    await client.query('BEGIN');
    try {
      await client.query('SELECT pg_advisory_xact_lock(1347242241)');
      const schema = database.identifier;
      let merchantsInserted = 0;
      let aggregatesInserted = 0;
      for (const row of merchants) {
        const merchant = await client.query(`INSERT INTO ${schema}.merchants(id,name,category) VALUES ($1,$2,$3) ON CONFLICT (id) DO NOTHING`, [row.id, row.name, row.category]);
        merchantsInserted += merchant.rowCount;
        const aggregate = await client.query(`INSERT INTO ${schema}.merchant_monthly_aggregates
          (merchant_id,reporting_month,gmv_paise,transaction_count,fee_revenue_paise,processing_costs_paise,
           refund_handling_costs_paise,chargeback_handling_costs_paise,fraud_losses_paise,support_costs_paise)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (merchant_id,reporting_month) DO NOTHING`,
        [row.id, `${row.reportingMonth}-01`, row.gmvPaise, row.transactionCount, row.feeRevenuePaise,
          row.processingCostsPaise, row.refundHandlingCostsPaise, row.chargebackHandlingCostsPaise, row.fraudLossesPaise, row.supportCostsPaise]);
        aggregatesInserted += aggregate.rowCount;
      }
      await client.query('COMMIT');
      return { merchantsInserted, aggregatesInserted };
    } catch (error) { await client.query('ROLLBACK'); throw error; }
  });
}
