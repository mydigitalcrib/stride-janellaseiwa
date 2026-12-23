// The whole way, from Stride OS to the creator's phone, with made-up data: STRIDE_OS="C:\path\to\os-stride-ai" npm run test:with-os
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/with-stride-os',
  outputDir: '.test-output/with-os',
  workers: 1,
  timeout: 75_000,
  reporter: [['list']],
  use: { actionTimeout: 8_000, channel: 'chrome', locale: 'en-GB', viewport: { width: 1268, height: 585 } },
  webServer: [
    { command: 'node tests/browser/serve.ts 5430', url: 'http://127.0.0.1:5430/robots.txt', timeout: 60_000, reuseExistingServer: false },
    { command: 'node tests/with-stride-os/serve.ts 5431', url: 'http://localhost:5431', timeout: 60_000, reuseExistingServer: false },
  ],
});
