import AxeBuilder from '@axe-core/playwright';
import { createClient } from '@supabase/supabase-js';
import { expect, test as base, type Page } from '@playwright/test';
import { LOCAL_SECRET } from '../../tools/local/server.ts';
import { noravale, solyteo } from '../../tools/demo/samples.ts';
import { DEMO_PASSWORD } from '../../tools/demo/seed.ts';

// Every test also fails if the page wrote an error in the console (a blocked file, a broken rule, a crash).
const test = base.extend<{ quiet: void }>({
  quiet: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && !/status of 40[03]/.test(m.text()) && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await use();
    expect(errors).toEqual([]);
  }, { auto: true }],
});
const manager = (baseURL: string) => createClient(baseURL, LOCAL_SECRET, { auth: { persistSession: false } });
async function enter(page: Page, email: string, password = DEMO_PASSWORD) {
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.locator('.hero').waitFor();
}
const PAGES = ['/', '/brands', '/brands?by=date', '/opportunities', '/trends', '/trends?show=ideas', '/goals', '/meetings', '/resources', '/more'];

test('a wrong password says so, without saying whether the email exists', async ({ page }) => {
  await page.goto('/');
  for (const email of ['nora@demo.test', 'nobody@demo.test']) {
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('not-the-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toHaveText(/don’t match/);
  }
});

test('the figures on the first page open the same number of brands', async ({ page }) => {
  await enter(page, 'nora@demo.test');
  for (const name of ['Brands contacted', 'Brands that came to us', 'Active conversations', 'In negotiation', 'Partnerships confirmed in']) {
    await page.goto('/');
    const row = page.locator('.ledger dl > div', { hasText: name });
    const number = Number(await row.locator('dd').textContent());
    expect(number).toBeGreaterThan(0);
    await row.getByRole('link').click();
    await expect(page.locator('.brands li')).toHaveCount(number);
  }
});

test('somebody else’s address shows nothing, also when it’s typed by hand', async ({ page }) => {
  await enter(page, 'nora@demo.test');
  const theirs = solyteo.snapshot;
  for (const at of [`/brands/${theirs.brands[0].id}`, `/opportunities/${theirs.opportunities[0].id}`, '/trends/weekly/1999-01-01', '/admin']) {
    await page.goto(at);
    await expect(page.getByRole('heading', { name: 'This isn’t here' })).toBeVisible();
    await expect(page.getByText(theirs.brands[0].brand_name)).toHaveCount(0);
  }
});

test('an answer to an opportunity is saved as an opinion, never as an acceptance', async ({ page, baseURL }) => {
  await enter(page, 'nora@demo.test');
  await page.goto('/opportunities');
  await page.getByRole('link', { name: /Marlow Paper Co/ }).click();
  await expect(page.getByText('It doesn’t accept anything, and nothing is sent to the brand.')).toBeVisible();
  await page.getByRole('button', { name: 'Suggest another rate' }).click();
  await page.locator('.answer').getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('alert')).toHaveText('Write the rate as a number.');
  await page.getByLabel(/The rate you have in mind/).fill('1,200');
  await page.getByLabel('Anything to add?').fill('With one more week, please.');
  await page.locator('.answer').getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('suggests another rate')).toBeVisible();
  await page.reload();
  await expect(page.getByText('With one more week, please.')).toBeVisible();
  const { data } = await manager(baseURL!).from('opportunities').select('status').eq('id', noravale.snapshot.opportunities[0].id).single();
  expect(data!.status).toBe('open');
});

test('a report: read it, mark an idea, comment, keep it, and find it again', async ({ page }) => {
  await enter(page, 'nora@demo.test');
  await page.goto('/trends');
  await expect(page.locator('.featured .new')).toBeVisible();
  await page.locator('.featured').getByRole('link', { name: 'Read the report' }).click();
  const piece = page.locator('article.piece', { hasText: 'The tiny habit' }).first();
  await piece.getByRole('button', { name: 'How to do it' }).click();
  await expect(piece.getByText('Catch the interruption.')).toBeVisible();
  await piece.getByRole('button', { name: 'Published' }).click();
  await piece.getByLabel('Link to your post').fill('https://www.instagram.com/p/sample');
  await piece.getByRole('button', { name: 'Add the link' }).click();
  await expect(piece.getByRole('link', { name: /instagram.com\/p\/sample/ })).toBeVisible();
  await piece.getByRole('button', { name: 'Comment' }).click();
  await piece.getByLabel('Write to Michelle about this idea').fill('I’ll do it on Sunday.');
  await piece.getByRole('button', { name: 'Send' }).click();
  await page.locator('.reader-top').getByRole('button', { name: 'Bookmark' }).click();
  await page.waitForTimeout(2800); // read for a moment: it stops being new
  await page.goto('/trends?show=bookmarks');
  await expect(page.locator('.shelf li')).toHaveCount(1);
  await expect(page.locator('.shelf .new')).toHaveCount(0);
  await page.goto('/trends?show=ideas');
  await page.getByLabel('My list').selectOption('published');
  await expect(page.locator('.found li')).toHaveCount(1);
  await page.getByRole('link', { name: /The tiny habit/ }).click();
  await expect(page.getByText('I’ll do it on Sunday.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'The tiny habit', exact: true })).toBeInViewport();
});

test('search and filters, and an earlier version of a report', async ({ page }) => {
  await enter(page, 'nora@demo.test');
  await page.goto('/trends?show=ideas');
  await page.getByPlaceholder('Search trends and ideas').fill('shutter');
  await expect(page.locator('.found li').first()).toContainText('Through my lens');
  await page.getByPlaceholder('Search trends and ideas').fill('nothing like this');
  await expect(page.getByText('Nothing matches.')).toBeVisible();
  const second = noravale.reports.find((r) => r.version === 2)!;
  await page.goto(`/trends/weekly/${second.period.start}`);
  await expect(page.getByText('Added a second source')).toBeVisible();
  await page.getByRole('link', { name: 'Version 1' }).click();
  await expect(page.getByText('You’re reading an earlier version.')).toBeVisible();
  await expect(page.locator('article.piece')).toHaveCount(3);
});

test('the PDF opens inside the portal and downloads', async ({ page }) => {
  await enter(page, 'nora@demo.test');
  await page.goto('/trends');
  await page.locator('.featured').getByRole('link', { name: 'Read the report' }).click();
  await page.getByRole('link', { name: 'PDF' }).click();
  await expect(page.locator('canvas[data-drawn]').first()).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download the PDF' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
});

test('goals, reflection, a meeting question and an agreed action are kept', async ({ page }) => {
  await enter(page, 'nora@demo.test');
  await page.goto('/goals');
  await page.getByRole('button', { name: 'One more: Try two carousels' }).click();
  await expect(page.locator('.goal', { hasText: 'Try two carousels' })).toContainText('2 of 2');
  await page.getByLabel('How did this month go for you?').fill('Slower, and better.');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  // Michelle's goals can't be moved from here.
  await expect(page.locator('.section', { has: page.getByRole('heading', { name: 'Michelle' }) }).getByRole('button')).toHaveCount(0);
  await page.goto('/meetings');
  await page.getByLabel('Add a question or a subject').fill('Can we talk about spring?');
  await page.getByRole('button', { name: 'Send' }).click();
  await page.getByRole('checkbox').check();
  await page.reload();
  await expect(page.getByText('Can we talk about spring?')).toBeVisible();
  await expect(page.getByRole('checkbox')).toBeChecked();
  await page.goto('/goals');
  await expect(page.locator('.goal', { hasText: 'Try two carousels' })).toContainText('2 of 2');
  await expect(page.getByLabel('How did this month go for you?')).toHaveValue('Slower, and better.');
});

test('each of the two has their own language and look', async ({ page, browser, baseURL, isMobile }) => {
  await enter(page, 'teo@demo.test');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Teo');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  if (isMobile) await page.goto('/more');
  else await page.getByRole('button', { name: 'Your settings' }).click();
  await page.getByRole('button', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
  const other = await browser.newContext({ baseURL });
  const sol = await other.newPage();
  await enter(sol, 'sol@demo.test');
  await expect(sol.locator('html')).toHaveAttribute('lang', 'es');
  await expect(sol.locator('html')).toHaveAttribute('data-mode', 'light');
  await other.close();
});

test('a new creator needs no new code: publish, invite, first visit, pause and leave', async ({ page, baseURL }) => {
  const m = manager(baseURL!);
  const ok = ({ data, error }: { data: unknown; error: unknown }) => { expect(error).toBeNull(); return data as any; };
  ok(await m.rpc('portal_publish', { p: { contract: 'byb.snapshot/1', creator: { slug: 'sample-third', display_name: 'Third Sample', greeting_name: 'Third', language: 'en', timezone: 'America/Bogota', theme: { base: 'house', accent: '#355e7a' }, profile: {} }, brands: [], opportunities: [], goals: [], months: [], meetings: [], actions: [], documents: [] } }));
  const invite = ok(await m.auth.admin.generateLink({ type: 'invite', email: 'third@demo.test', options: { data: { name: 'Third' } } }));
  ok(await m.rpc('portal_add_member', { p_slug: 'sample-third', p_user: invite.user.id, p_name: 'Third', p_language: 'en' }));
  const link = `/welcome#token_hash=${invite.properties.hashed_token}&type=invite`;
  await page.goto(link);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome, Third' })).toBeVisible();
  await page.getByLabel('New password').fill('a-long-sample-password');
  await page.getByLabel('The same password again').fill('a-long-sample-password');
  await page.getByRole('button', { name: 'Save and open my portal' }).click();
  await expect(page.locator('.hero')).toContainText('Third');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'house');
  for (const at of PAGES) { await page.goto(at); await expect(page.locator('main h1')).toBeVisible(); }
  ok(await m.rpc('portal_set_status', { p_slug: 'sample-third', p_status: 'paused' }));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your portal is taking a break' })).toBeVisible();
  ok(await m.rpc('portal_set_status', { p_slug: 'sample-third', p_status: 'offboarded' }));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'There’s no portal for this account' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByLabel('Email')).toBeVisible();
  // The link was for once.
  await page.goto('about:blank');
  await page.goto(link);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('already been used or has expired')).toBeVisible();
});

// With "less movement" on, a colour must change at once. If it's animated, even for an instant, the text is dark on a dark page until it catches up.
test('with less movement, no text is ever in the other look’s colour', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the same on both sizes');
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await enter(page, 'nora@demo.test');
  await page.addInitScript(() => {
    const seen: string[] = ((window as any).wrongColours = []);
    const look = () => {
      const title = document.querySelector('main h1');
      if (title && document.documentElement.dataset.mode === 'dark' && getComputedStyle(title).color !== 'rgb(241, 233, 223)') seen.push(getComputedStyle(title).color);
      requestAnimationFrame(look);
    };
    look();
    new MutationObserver(look).observe(document, { subtree: true, childList: true });
  });
  for (const address of ['/opportunities', '/trends?show=ideas', '/goals']) {
    await page.goto(address);
    await page.locator('main h1').waitFor();
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => (window as any).wrongColours.slice(0, 3)), address).toEqual([]);
  }
});

// The colours are the same on both sizes, so contrast is checked on the computer in both looks, and everything else once per size.
for (const who of ['nora', 'sol'] as const) for (const look of ['light', 'dark'] as const) for (const half of [0, 1]) {
  test(`pages fit and are readable: ${who}, ${look}, part ${half + 1}`, async ({ page, isMobile }) => {
    await page.emulateMedia({ colorScheme: look, reducedMotion: 'reduce' });
    await enter(page, `${who}@demo.test`);
    const demo = who === 'nora' ? noravale : solyteo;
    const all = [...PAGES, `/brands/${demo.snapshot.brands[0].id}`, `/opportunities/${demo.snapshot.opportunities[0].id}`, `/trends/weekly/${demo.reports.filter((r) => r.type === 'weekly').at(-1)!.period.start}`];
    for (const address of all.filter((_, i) => i % 2 === half)) {
      await page.goto(address);
      await page.locator('main h1').waitFor();
      if (address.startsWith('/trends/')) await page.locator('.piece').first().waitFor();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${address} is wider than the screen`).toBeLessThanOrEqual(0);
      if (isMobile && look === 'dark') continue;
      const axe = new AxeBuilder({ page });
      const { violations } = await (look === 'dark' ? axe.withRules(['color-contrast']) : axe.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])).analyze();
      expect(violations.map((v) => `${address} ${v.id}: ${v.nodes.map((n) => `${n.target} ${n.any[0]?.message || ''}`).slice(0, 3).join(' | ')}`)).toEqual([]);
    }
  });
}

test('by keyboard: skip the menu, and a new page starts at its title', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones have no keyboard');
  await enter(page, 'nora@demo.test');
  await page.reload();
  await page.locator('.hero').waitFor();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to the content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await page.getByRole('link', { name: 'Goals', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Goals' })).toBeFocused();
  await page.getByRole('button', { name: 'Your settings' }).press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Your settings' })).toBeFocused();
});

test('nothing moves for people who ask for less movement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, 'nora@demo.test');
  const moving = await page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => parseFloat(getComputedStyle(e).animationDuration) > 0.01 && getComputedStyle(e).animationName !== 'none').length);
  expect(moving).toBe(0);
});
