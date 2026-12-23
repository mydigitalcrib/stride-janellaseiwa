import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/browser',
  outputDir: '.test-output/browser',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  reporter: [['list']],
  use: { channel: 'chrome', locale: 'en-GB', trace: 'off' },
  projects: [
    { name: 'computer', testMatch: 'portal.spec.ts', use: { baseURL: 'http://127.0.0.1:5420', viewport: { width: 1268, height: 585 } } },
    { name: 'own site', testMatch: 'site.spec.ts', use: { baseURL: 'http://127.0.0.1:5422', viewport: { width: 1268, height: 585 } } },
    { name: 'phone', testMatch: 'portal.spec.ts', use: { baseURL: 'http://127.0.0.1:5421', viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
  ],
  webServer: ['5420', '5421', '5422 own'].map((is) => [is, is.slice(0, 4)]).map(([is, port]) => ({ command: `node tests/browser/serve.ts ${is}`, url: `http://127.0.0.1:${port}/robots.txt`, timeout: 60_000, reuseExistingServer: false })),
});
