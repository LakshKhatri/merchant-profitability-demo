import express from 'express';
import { createHmac, randomBytes } from 'node:crypto';
import { CSV_TEMPLATE, CsvError } from './domain/csv.js';
import { explainMerchant } from './domain/explanations.js';
import { pricingReference, simulatePricing, PricingValidationError } from './domain/pricing.js';
import { calculateMerchant, calculatePortfolio } from './domain/profitability.js';
import { merchantRepository } from './repositories/merchantRepository.js';
import { DatabaseUnavailableError } from './db/database.js';
import { REPORTING_MONTH } from './reporting.js';

export function createApp({ repository = merchantRepository, env = process.env, staticDirectory } = {}) {
  const app = express();
  const csvImportEnabled = env.NODE_ENV !== 'production';
  const previewSecret = randomBytes(32);
  const signPreview = (csv) => createHmac('sha256', previewSecret).update(csv).digest('hex');
  app.disable('x-powered-by');
  app.use('/api', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  app.get('/api/health', (_request, response) => response.json({ status: 'ok' }));
  app.get('/api/config', (_request, response) => response.json({ csvImportEnabled }));
  app.get('/api/ready', async (_request, response) => {
    await repository.checkReady();
    response.json({ status: 'ready', database: 'ready' });
  });
  const metadata = { storage: 'postgresql', dataSource: 'synthetic', currency: 'INR', moneyUnit: 'paise', reportingMonth: REPORTING_MONTH };
  app.get('/api/csv/template', (_request, response) => response.type('text/csv').attachment('merchant-import-template.csv').send(CSV_TEMPLATE));
  app.post('/api/csv/:action', (request, response, next) => {
    if (request.params.action === 'import' && !csvImportEnabled) {
      return response.status(403).json({ code: 'IMPORT_DISABLED', error: 'Saving CSV imports is disabled on the shared demo. Template downloads and validation previews remain available.' });
    }
    next();
  }, express.json({ limit: '2mb' }), async (request, response) => {
    const { csv, previewToken } = request.body ?? {};
    if (typeof csv !== 'string' || Buffer.byteLength(csv, 'utf8') > 1000000) throw new CsvError('CSV must be UTF-8 text, at most 1,000,000 bytes.');
    if (request.params.action === 'preview') {
      const preview = await repository.previewCsv(csv);
      return response.json({ ...preview, previewToken: preview.errors.length || !csvImportEnabled ? null : signPreview(csv) });
    }
    if (request.params.action === 'import') {
      if (typeof previewToken !== 'string' || previewToken !== signPreview(csv)) throw new CsvError('A valid preview of this exact file is required. Preview the file again.');
      return response.json(await repository.importCsv(csv));
    }
    response.status(404).json({ error: 'API endpoint not found.' });
  });
  app.get('/api/merchants', async (_request, response) => {
    const merchants = await repository.listMerchants();
    // Validate portfolio invariants (unique IDs and one month), as well as each row.
    const portfolio = calculatePortfolio(merchants);
    response.json({ ...metadata, reportingMonth: portfolio.reportingMonth ?? REPORTING_MONTH, merchants: merchants.map((merchant) => ({ ...calculateMerchant(merchant), insights: explainMerchant(merchant), pricingReference: pricingReference(merchant) })) });
  });
  app.get('/api/portfolio', async (_request, response) => {
    const portfolio = calculatePortfolio(await repository.listMerchants());
    response.json({ ...metadata, reportingMonth: portfolio.reportingMonth ?? REPORTING_MONTH, portfolio });
  });
  app.post('/api/pricing/simulate', express.json({ limit: '16kb' }), async (request, response) => {
    const { merchantId, proposedFeeRatePercent } = request.body ?? {};
    if (typeof merchantId !== 'string' || !merchantId.trim() || merchantId.length > 64) {
      throw new PricingValidationError('merchantId must be a non-empty string of at most 64 characters.');
    }
    const merchant = await repository.findMerchant(merchantId);
    if (!merchant) throw new PricingValidationError('Merchant not found.', 404);
    // Only these two request fields are read. Baseline costs/revenue always come from the repository.
    response.json({ ...metadata, reportingMonth: merchant.reportingMonth, ...simulatePricing(merchant, proposedFeeRatePercent) });
  });
  app.use('/api', (_request, response) => response.status(404).json({ error: 'API endpoint not found.' }));
  if (staticDirectory) {
    app.use(express.static(staticDirectory, {
      dotfiles: 'deny',
      setHeaders: (response, path) => {
        response.set('Cache-Control', path.endsWith('.html') ? 'no-store' : 'public, max-age=3600');
        response.set('X-Content-Type-Options', 'nosniff');
      },
    }));
  }
  app.use((error, _request, response, _next) => {
    if (error instanceof CsvError) return response.status(error.status).json({ error: error.message, preview: error.preview });
    if (error instanceof DatabaseUnavailableError) return response.status(503).json({ error: error.message, code: 'DATABASE_UNAVAILABLE' });
    if (error instanceof PricingValidationError) return response.status(error.status).json({ error: error.message });
    if (error.type === 'entity.parse.failed') return response.status(400).json({ error: 'Request body must be valid JSON.' });
    if (error.type === 'entity.too.large') return response.status(413).json({ error: 'Request body exceeds the endpoint size limit.' });
    console.error('API calculation/data validation failed.');
    response.status(500).json({ error: 'Unable to calculate profitability. Check backend data and logs.' });
  });
  return app;
}
