import { defineConfig } from '@playwright/test';

// Uses existing project services; never stops/replaces an occupied port.
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  use: { baseURL: process.env.TEST_BASE_URL || 'http://127.0.0.1:5186', channel: 'msedge', headless: true },
});
