CREATE DOMAIN nonnegative_safe_integer AS bigint
  CHECK (VALUE BETWEEN 0 AND 9007199254740991);

CREATE TABLE merchants (
  id text PRIMARY KEY CHECK (length(btrim(id)) > 0),
  name text NOT NULL CHECK (length(btrim(name)) > 0),
  category text NOT NULL CHECK (length(btrim(category)) > 0)
);

CREATE TABLE merchant_monthly_aggregates (
  merchant_id text NOT NULL REFERENCES merchants(id),
  reporting_month date NOT NULL CHECK (reporting_month >= DATE '0001-01-01' AND EXTRACT(DAY FROM reporting_month) = 1),
  gmv_paise nonnegative_safe_integer NOT NULL,
  transaction_count nonnegative_safe_integer NOT NULL,
  fee_revenue_paise nonnegative_safe_integer NOT NULL,
  processing_costs_paise nonnegative_safe_integer NOT NULL,
  refund_handling_costs_paise nonnegative_safe_integer NOT NULL,
  chargeback_handling_costs_paise nonnegative_safe_integer NOT NULL,
  fraud_losses_paise nonnegative_safe_integer NOT NULL,
  support_costs_paise nonnegative_safe_integer NOT NULL,
  PRIMARY KEY (merchant_id, reporting_month),
  CHECK (processing_costs_paise::numeric + refund_handling_costs_paise::numeric +
    chargeback_handling_costs_paise::numeric + fraud_losses_paise::numeric + support_costs_paise::numeric <= 9007199254740991)
);
COMMENT ON TABLE merchant_monthly_aggregates IS 'Monthly synthetic data; GMV is not fee revenue. Five cost categories are mutually exclusive.';
COMMENT ON COLUMN merchant_monthly_aggregates.refund_handling_costs_paise IS 'Handling fees only, never refunded purchase principal.';
