// This creator's own site: its look, its sample portal and its pictures, and that it opens nobody else's.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { demo } from '../../site/demo.ts';
import { SITE } from '../../site/site.ts';
import { noravale } from '../../tools/demo/samples.ts';
import { DEMO_PASSWORD } from '../../tools/demo/seed.ts';

async function enter(page: Page, email: string) {
  await page.goto('/');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(DEMO_PASSWORD);
  await page.locator('button[type=submit]').click();
}
test('the sign-in page has this creator’s look and reads well', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', SITE.theme.base);
    await page.locator('main h1').waitFor();
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  }
});
test('it opens this creator’s portal, on a computer and on a phone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, demo.people[0].email);
  await expect(page.locator('.hero')).toContainText(demo.people[0].name);
  for (const size of [{ width: 1268, height: 585 }, { width: 375, height: 812 }]) {
    await page.setViewportSize(size);
    for (const at of ['/', '/brands', '/opportunities', '/trends', '/goals', '/meetings', '/resources']) {
      await page.goto(at);
      await page.locator('main h1').waitFor();
      await expect(page.locator('html')).toHaveAttribute('data-theme', SITE.theme.base);
      await page.waitForFunction(() => [...document.images].every((i) => i.complete));
      expect(await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src)), `${at}: pictures`).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${at}: too wide`).toBeLessThanOrEqual(0);
    }
  }
});
test('somebody with another creator’s account finds nothing on this link', async ({ page }) => {
  await enter(page, noravale.people[0].email);
  await expect(page.getByRole('heading', { name: 'There’s no portal for this account' })).toBeVisible();
  for (const name of [noravale.snapshot.brands[0].brand_name, demo.snapshot.brands[0].brand_name]) await expect(page.getByText(name)).toHaveCount(0);
  await expect(page.locator('.hero')).toHaveCount(0);
});
