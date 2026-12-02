import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './deployment', testMatch: 'public.spec.js',
  timeout: 180000, expect: { timeout: 15000 },
  workers: 1, reporter: 'list',
  use: { channel: 'msedge', headless: true },
});
