// Fictional, deterministic monthly aggregates. All monetary literals are integer paise.
// Costs are mutually exclusive; refund costs are handling fees, not purchase refunds.
import { REPORTING_MONTH } from '../reporting.js';
export { REPORTING_MONTH };
const rows = [
  ['M001', 'Cedar Basket', 'Grocery', 125000000, 4200, 2500000, 1400000, 40000, 20000, 30000, 110000],
  ['M002', 'Amber Thread', 'Apparel', 68000000, 2100, 1360000, 900000, 65000, 80000, 140000, 230000],
  ['M003', 'Paper Lantern Books', 'Books', 92000000, 1500, 1840000, 1050000, 30000, 10000, 0, 100000],
  ['M004', 'Circuit Cove', 'Electronics', 45000000, 1200, 900000, 650000, 50000, 75000, 125000, 100000],
  ['M005', 'Juniper Table', 'Dining', 30000000, 1000, 600000, 450000, 20000, 30000, 0, 100000],
  ['M006', 'Cloudtrail Escapes', 'Travel', 110000000, 800, 2200000, 1200000, 180000, 220000, 350000, 300000],
  ['M007', 'Willow Wellness', 'Wellness', 58000000, 2300, 1160000, 700000, 10000, 5000, 0, 85000],
  ['M008', 'Clay Finch Studio', 'Home & craft', 21000000, 700, 420000, 270000, 15000, 5000, 0, 30000],
  ['M009', 'Pixel Orchard', 'Digital goods', 76000000, 1600, 1520000, 1000000, 45000, 90000, 180000, 250000],
  ['M010', 'Meadow Essentials', 'Grocery', 145000000, 5200, 2900000, 1700000, 60000, 40000, 20000, 180000],
  ['M011', 'Brightbridge Learning', 'Education', 8000000, 400, 0, 120000, 0, 0, 0, 30000],
  ['M012', 'Harbor Petals', 'Flowers', 0, 0, 0, 0, 0, 0, 0, 0],
];

export const sampleMerchants = Object.freeze(rows.map(([
  id, name, category, gmvPaise, transactionCount, feeRevenuePaise,
  processingCostsPaise, refundHandlingCostsPaise, chargebackHandlingCostsPaise,
  fraudLossesPaise, supportCostsPaise,
]) => Object.freeze({
  id, name, category, reportingMonth: REPORTING_MONTH, gmvPaise, transactionCount, feeRevenuePaise,
  processingCostsPaise, refundHandlingCostsPaise, chargebackHandlingCostsPaise,
  fraudLossesPaise, supportCostsPaise,
})));
