// Pictures of every page, for looking at the design: node tools/local/shots.ts [folder] [filter]
// Starts its own copy of the local portal, so it doesn't touch the one you may have open.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'vite';
import { demo } from '../../site/demo.ts';
import { startBackend } from './server.ts';

const out = process.argv[2] || '.test-output/shots';
const only = process.argv[3] || '';
fs.mkdirSync(out, { recursive: true });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'byb-shots-'));
const backend = await startBackend({ dir, port: 5321 });
Object.assign(process.env, backend.env);
const site = await createServer({ server: { port: 5320, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', cacheDir: 'node_modules/.vite-shots' });
await site.listen();
const browser = await chromium.launch({ channel: 'chrome' });
const SIZES = { desk: { width: 1268, height: 585 }, phone: { width: 375, height: 812 } };
const PAGES = { overview: '/', brands: '/brands', brand: '/brands#first', offers: '/opportunities', offer: '/opportunities#first', trends: '/trends', ideas: '/trends?show=ideas', reader: '/trends#first', pdf: '/trends#pdf', goals: '/goals', meetings: '/meetings', resources: '/resources', more: '/more' };
const problems: string[] = [];
await Promise.all([demo.people[0].name].flatMap((who) => Object.entries(SIZES).flatMap(([size, viewport]) => (['light', 'dark'] as const).map(async (colorScheme) => {
  const tag = `${who.toLowerCase()}-${size}-${colorScheme}`;
  if (only && !tag.includes(only.split('/')[0])) return;
  const context = await browser.newContext({ viewport, colorScheme, reducedMotion: 'reduce', deviceScaleFactor: 1, isMobile: size === 'phone', hasTouch: size === 'phone' });
  const page = await context.newPage();
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`${tag}: ${m.text()}`));
  page.on('pageerror', (e) => problems.push(`${tag}: ${e.message}`));
  await page.goto('http://127.0.0.1:5320/');
  await page.locator('main h1').waitFor();
  if (size === 'desk') await page.waitForTimeout(400), await page.screenshot({ path: path.join(out, `${tag}-door.png`) });
  await page.getByRole('button', { name: who, exact: true }).click();
  await page.locator('.hero').waitFor();
  for (const [name, address] of Object.entries(PAGES)) {
    if (only.includes('/') && name !== only.split('/')[1]) continue;
    const [at, extra] = address.split('#');
    await page.goto(`http://127.0.0.1:5320${at}`);
    await page.locator('main h1').waitFor();
    if (extra) {
      if (at === '/trends') { await page.locator('.featured h2 a').click(); await page.locator('.piece').first().waitFor(); } else { await page.locator('main li a').first().click(); await page.locator('.back').waitFor(); }
      if (extra === 'pdf') { await page.locator('a[href$="/pdf"]').click(); await page.locator('canvas[data-drawn]').first().waitFor(); }
    }
    await page.waitForTimeout(250);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (wide > 0) problems.push(`${tag} ${name}: ${wide}px wider than the screen`);
    await page.screenshot({ path: path.join(out, `${tag}-${name}.png`), fullPage: name !== 'pdf' });
  }
  await context.close();
}))));
await browser.close();
await site.close();
await backend.close();
fs.rmSync(dir, { recursive: true, force: true });
console.log(problems.length ? [...new Set(problems)].join('\n') : 'No errors on any page.');
process.exit(0);
