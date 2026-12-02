import { test } from '@playwright/test';
import { verifyDemo } from './demo-workflow.js';

test('public HTTPS demo: original portfolio, simulations, CSV exports and import protection', async ({ page }) => {
  const url = process.env.DEMO_BASE_URL;
  if (!url || new URL(url).protocol !== 'https:' || /^(localhost|127\.|\[::1\])/.test(new URL(url).hostname)) {
    throw new Error('Set DEMO_BASE_URL to the real public HTTPS deployment URL. Local HTTP does not verify deployment.');
  }
  await verifyDemo(page, url);
});
