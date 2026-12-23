import { expect, test, type Page } from '@playwright/test';

const OS = 'http://localhost:5431';
const PORTAL = 'http://127.0.0.1:5430';
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const report = (over = {}) => ({
  schema: 'byb.trend-report/1', creator: 'maraquill', type: 'weekly', language: 'en', title: 'Small rooms, big light', summary: 'Three invented things worth filming this week, for a test.', period: { start: day(-6), end: day(0) }, version: 1, createdBy: 'claude', figuresChecked: true,
  items: [{ key: 'one-window', kind: 'idea', nature: 'suggestion', name: 'One window, all day', description: 'Film the same window from morning to night.', platforms: ['Instagram'] }], ...over,
});
const file = (r: object, name = 'report.json') => ({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(r)) });

test('Michelle prepares, previews and publishes; the creator reads and answers; the answer comes back', async ({ page, browser }) => {
  const errors: string[] = [];
  const watch = (p: Page) => { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); };
  watch(page);
  const shot = async (name: string, p = page) => { await p.waitForTimeout(900); await p.screenshot({ path: `.test-output/shots/os-${name}.png` }); };
  const dialog = () => page.getByRole('dialog').last();
  // The menu closes when the page moves, and the browser moves it by itself to reach the button: so it's tried again.
  const choose = (button: string, item: string | RegExp) => expect(async () => {
    await page.getByRole('button', { name: button }).click();
    await page.getByRole('menuitem', { name: item }).click({ timeout: 1000 });
  }).toPass();
  const tab = (name: string | RegExp) => page.locator('.pageTabs').getByRole('button', { name }).click();

  await page.goto(`${OS}/#/creator-portals`);
  await page.getByText('No portals yet').waitFor();
  await page.getByRole('button', { name: 'New portal' }).click();
  await dialog().getByRole('button', { name: /Mara Quill/ }).click();
  await expect(page.getByRole('heading', { name: 'Mara Quill' })).toBeVisible();

  // Brands: she chooses which, nothing is ticked for her.
  await page.getByRole('button', { name: 'Add brands' }).click();
  expect(await dialog().getByRole('checkbox', { checked: true }).count()).toBe(0);
  await shot('share');
  for (const box of await dialog().getByRole('checkbox').all()) await box.check();
  await dialog().getByRole('button', { name: 'Add 3' }).click();
  await page.locator('.portalPart').filter({ hasText: 'Brands they can see' }).getByRole('button', { name: /Tin Lantern/ }).click();
  await dialog().getByLabel('Your note to the creator').fill('Write to them at pat@tinlantern.test');
  await dialog().getByRole('button', { name: 'Save' }).click();

  await choose('Share one', /Plum Post/);
  await expect(dialog()).toContainText('agreed GBP 950');
  await expect(dialog().getByLabel('Payment they can see')).toHaveValue('');
  await dialog().getByLabel('What it’s about').fill('One Reel setting up an undated planner.');
  await dialog().getByLabel('Payment they can see').fill('950');
  await shot('opportunity');
  await dialog().getByRole('button', { name: 'Save' }).click();
  await page.getByLabel(/What do you want Mara to know/).fill('A quiet week before the new year. Paper brands are opening up.');
  await tab('Goals and meetings');
  await page.getByRole('button', { name: 'Add goal' }).click();
  await dialog().getByLabel('Goal', { exact: true }).fill('Try two carousels');
  await dialog().getByLabel('How many').fill('2');
  await dialog().getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Try two carousels')).toBeVisible();
  await shot('goals');

  // The preview is the real portal, and it won't let an email address out.
  await page.getByRole('button', { name: /Preview and publish/ }).click();
  const inside = page.frameLocator('.previewStage iframe');
  await expect(inside.locator('.hero')).toContainText('Mara');
  await expect(dialog()).toContainText('has an email address (pat@tinlantern.test)');
  await expect(dialog().getByRole('button', { name: 'Publish' })).toBeDisabled();
  await shot('stopped');
  await dialog().getByRole('button', { name: 'Open it' }).click();
  await dialog().getByLabel('Your note to the creator').fill('They like slow, quiet videos.');
  await dialog().getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: /Preview and publish/ }).click();
  await expect(inside.locator('.hero')).toContainText('Mara');
  await shot('preview');
  await dialog().getByRole('button', { name: 'Phone' }).click();
  await shot('preview-phone');
  await dialog().getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('Published. Mara can see it now.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Preview', exact: true })).toBeVisible();
  await tab('Brands');
  await shot('brands');

  // A report: a wrong one says what to correct; a right one is read before it's approved.
  await tab(/Reports/);
  await page.getByLabel('Report files').setInputFiles(file(report({ title: '' })));
  await expect(dialog()).toContainText('title is empty');
  await dialog().getByRole('button', { name: 'Close' }).click();
  await page.getByLabel('Report files').setInputFiles([file(report()), { name: 'report.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>') }]);
  await page.getByRole('button', { name: 'Read it' }).click();
  await expect(inside.locator('h1')).toContainText('Small rooms, big light');
  await shot('report');
  await dialog().getByRole('button', { name: 'Approve and publish' }).click();
  await expect(page.getByText('Published. Mara can read it now.')).toBeVisible();
  await shot('reports');

  // Access: a private link for one person.
  await tab('Profile and access');
  await page.getByRole('button', { name: 'Give access' }).click();
  await dialog().getByRole('button', { name: 'Make the link' }).click();
  const link = await dialog().getByLabel('Private link').inputValue();
  expect(link).toMatch(/^http:\/\/127\.0\.0\.1:5430\/welcome#token_hash=\w+&type=invite$/);
  await dialog().getByRole('button', { name: 'Close' }).click();
  await shot('access');

  // Mara, on her phone.
  const phone = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const hers = await phone.newPage();
  watch(hers);
  await hers.goto(link);
  await hers.getByRole('button').first().click();
  await hers.locator('input[type=password]').first().waitFor();
  for (const box of await hers.locator('input[type=password]').all()) await box.fill('a-long-test-password');
  await hers.getByRole('button').last().click();
  await expect(hers.locator('.hero')).toContainText('Mara');
  expect(await hers.locator('body').innerText()).not.toMatch(/PRIVATE|Moss & Linen/); // nothing internal, nothing of the other creators
  await shot('hers', hers);
  await hers.goto(`${PORTAL}/brands`);
  await expect(hers.locator('main')).toContainText('Tin Lantern');
  await hers.goto(`${PORTAL}/opportunities`);
  await hers.getByRole('link', { name: /A year on paper|Plum Post/ }).first().click();
  await hers.getByRole('button', { name: 'I’m interested', exact: true }).click();
  await hers.getByLabel('Anything to add?').fill('I have a planner like that.');
  await hers.locator('.answer').getByRole('button', { name: 'Send' }).click();
  await expect(hers.getByText('I have a planner like that.')).toBeVisible();
  await shot('hers-answer', hers);

  // Back in Stride OS.
  await tab(/Their answers/);
  await page.getByRole('button', { name: 'Check now' }).click();
  await expect(page.getByText('Interested: Plum Post')).toBeVisible();
  await page.getByRole('button', { name: 'Answer', exact: true }).click();
  await dialog().getByLabel('Your answer').fill('Lovely, I’ll ask them about dates.');
  await dialog().getByRole('button', { name: 'Send to the portal' }).click();
  await expect(page.getByText('You: Lovely')).toHaveCount(0); // it's read now, so it left “To read”
  await page.locator('.dayChips').getByRole('button', { name: 'Everything' }).click();
  await expect(page.getByText('You: Lovely')).toBeVisible();
  await shot('answers');
  await hers.reload();
  await expect(hers.locator('main')).toContainText('Lovely, I’ll ask them about dates.');

  // Taking access away works at once.
  await tab('Profile and access');
  await choose('More for Mara', 'Remove');
  await dialog().getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('Mara can’t open it any more')).toBeVisible();
  await hers.reload();
  await expect(hers.locator('body')).not.toContainText('Plum Post');

  // And the end: offboard, then delete everything online.
  await page.getByRole('button', { name: 'Offboard' }).click();
  await dialog().getByRole('button', { name: 'Offboard' }).click();
  await page.getByRole('button', { name: 'Delete the portal' }).click();
  await dialog().getByRole('button', { name: 'Delete for good' }).click();
  await expect(page.getByText('No portals yet')).toBeVisible();
  expect(errors).toEqual([]);
});
