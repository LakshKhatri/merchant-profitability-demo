import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db/database.js';
import { createMerchantRepository } from '../../backend/src/repositories/merchantRepository.js';
import { verifyDemo } from '../deployment/demo-workflow.js';

test('production build and API share one origin; protected read-only demo workflow', async ({ page }) => {
  process.loadEnvFile(new URL('../../backend/.env', import.meta.url));
  const db = createDatabase();
  const server = createApp({
    repository: createMerchantRepository(db), env: { NODE_ENV: 'production' },
    staticDirectory: fileURLToPath(new URL('../dist/', import.meta.url)),
  }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    await verifyDemo(page, `http://127.0.0.1:${server.address().port}/`);
  } finally { await new Promise((resolve) => server.close(resolve)); await db.close(); }
});

test('import controls fail closed if server policy cannot be read', async ({ page }) => {
  await page.route('**/api/config', (route) => route.fulfill({ status: 503, json: {} }));
  await page.goto('/');
  await expect(page.getByText(/Import availability could not be checked/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirm import' })).toBeDisabled();
});
