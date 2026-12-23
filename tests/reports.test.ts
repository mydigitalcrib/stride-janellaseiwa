import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { checkReport } from '../contract/contract.js';
import { noravale as nora } from '../tools/demo/samples.ts';
import { reportFromPdf } from '../tools/reports/from-pdf.ts';
import { reportFromYaml } from '../tools/reports/from-yaml.ts';
import { reportPdf } from '../tools/reports/pdf.ts';

const schema = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../contract/trend-report.schema.json'), 'utf8'));
// The shape of a weekly report site's issue, with invented words.
const ISSUE = `
number: 7
topic: Home
start: 2026-12-04
end: 2026-12-10
draft: false
figuresChecked: true
homeLine: One line.
headline: [Quiet, "*mornings.*"]
lede: A made-up issue to test the importer with, long enough to be a summary.
week:
  items:
    - { title: One, body: First thing. }
five:
  items:
    - title: The slow start
      makeItYours: Keep the kettle in.
      what: Somebody filmed a slow morning.
      more: It was one video.
      hook: “I left the boring bits in.”
      ways: ["“Second line.”", Film it once.]
      careful: Not advice.
      brands: Tea, home
      links: [{ label: See it, url: https://www.instagram.com/reel/sample/ }]
    - { title: The slow start, makeItYours: Again., what: No source for this one., more: "", hook: Hm., ways: [Do it.], brands: Home, links: [] }
talking:
  questions: [{ text: How?, link: { label: Comment, url: https://www.tiktok.com/@sample/video/1 } }, { text: Why? }]
ideas:
  segments: [{ id: a, label: Mornings }]
  items:
    - { id: 1, segment: a, stage: For everyone, title: Toast, format: Reel, time: 3 shots, level: Easy, hook: Burnt again., shots: [Toast., Smoke.] }
challenge: { headline: [Three, "*days*"], body: Do it three times., steps: [One., Two.], closer: That’s it. }
originals: { notes: [One comment isn’t an audience.], groups: [{ title: A, links: [{ label: Page, url: http://example.com/a }] }] }
`;

test('an issue of a report site becomes a report file, without adding anything', () => {
  const r: any = reportFromYaml(ISSUE, { creator: 'noravale' });
  assert.deepEqual(checkReport(r, schema).errors, []);
  assert.equal(r.title, 'Quiet mornings');
  assert.deepEqual(r.period, { start: '2026-12-04', end: '2026-12-10' });
  assert.deepEqual(r.items.map((i: any) => [i.key, i.kind, i.nature]), [['the-slow-start', 'trend', 'observed'], ['the-slow-start-2', 'idea', 'suggestion'], ['toast', 'idea', 'suggestion']]);
  assert.deepEqual([r.items[0].platforms, r.items[0].hook, r.items[0].brandCategories], [['Instagram'], 'I left the boring bits in.', ['Tea', 'Home']]);
  assert.equal(r.items[2].pillar, 'Mornings');
  assert.equal(r.items[0].maturity, undefined);
  assert.equal(r.items[0].whyItFits, undefined);
  assert.equal(r.sources[0].url, 'https://example.com/a');
  assert.throws(() => reportFromYaml(ISSUE.replace('draft: false', 'draft: true'), { creator: 'noravale' }), /draft/);
  assert.throws(() => reportFromYaml('a: 1', { creator: 'noravale' }), /doesn’t look like/);
});

test('a PDF gives its text in order, by headings, and never invents trends', async () => {
  const source: any = nora.reports[3];
  const { report, pages } = await reportFromPdf(await reportPdf(source), { creator: 'noravale', type: 'weekly', ...source.period });
  assert.ok(pages >= 2);
  assert.deepEqual(checkReport(report, schema).errors, []);
  assert.equal(report.title, source.title);
  assert.deepEqual([report.items, report.figuresChecked], [[], false]);
  const titles = report.sections.map((s) => s.title);
  for (const item of source.items) assert.ok(titles.includes(item.name), item.name);
  assert.match(report.sections.find((s) => s.title === source.items[0].name)!.paragraphs.join(' '), /filmed from above/);
});
