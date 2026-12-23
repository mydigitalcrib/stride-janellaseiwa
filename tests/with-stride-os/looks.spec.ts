// The new page in the looks Michelle uses. It leaves pictures in .test-output/shots and checks that nothing is wider than the window.
import { expect, test } from '@playwright/test';

const LOOKS = [['cozy', 'light'], ['cozy', 'dark'], ['cafe', 'light'], ['glass', 'light']];
test('the page and its windows in every look', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 1268, height: 585 }, reducedMotion: 'reduce' })).newPage();
  await page.goto('http://localhost:5431/#/creator-portals');
  await page.getByRole('button', { name: 'New portal' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Ivo Lark/ }).click();
  await page.getByRole('button', { name: 'Add brands' }).click();
  for (const box of (await page.getByRole('dialog').getByRole('checkbox').all()).slice(0, 2)) await box.check();
  await page.getByRole('dialog').getByRole('button', { name: /^Add/ }).click();
  for (const [theme, mode] of LOOKS) {
    // The look is saved with the data, so it's changed from inside the app and loaded again.
    await page.evaluate(([t, m]) => localStorage.setItem('stride-talent-workspace:appearance:v1', JSON.stringify({ theme: t, mode: m, version: 2 })), [theme, mode]);
    await page.waitForTimeout(1500);
    await page.reload();
    const shot = async (name: string) => { await page.waitForTimeout(800); await page.screenshot({ path: `.test-output/shots/look-${theme}-${mode}-${name}.png` }); };
    await page.getByRole('button', { name: /Ivo Lark/ }).first().click();
    await page.getByRole('button', { name: 'Add brands' }).scrollIntoViewIfNeeded();
    await shot('page');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.getByRole('button', { name: /^Preview/ }).click();
    await page.frameLocator('iframe').locator('.hero').waitFor();
    await shot('preview');
    await page.getByRole('button', { name: 'Keep editing' }).click();
  }
});
