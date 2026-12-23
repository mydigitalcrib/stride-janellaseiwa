import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { BRAND_STATUSES, PUBLIC_FIELDS, checkReport, checksumOf, identityOf, leaksIn, schemaErrors } from '../contract/contract.js';
import { demo } from '../site/demo.ts';
import { SAMPLES } from '../tools/demo/samples.ts';

const ALL = [...SAMPLES, demo];

const ROOT = path.resolve(import.meta.dirname, '..');
const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'contract/trend-report.schema.json'), 'utf8'));
const reports: any[] = ALL.flatMap((d) => d.reports as any[]);
const good = reports[3];
const change = (edit: (r: any) => void) => { const r = structuredClone(good); edit(r); return r; };
const problems = (r: any) => checkReport(r, schema).errors.map((e) => `${e.at} ${e.message}`).join('\n');

test('the demo reports follow the format', () => { for (const r of reports) assert.equal(problems(r), '', r.title); });

test('our small reader agrees with a full JSON Schema one', () => {
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  ((addFormats as any).default ?? addFormats)(ajv);
  const full = ajv.compile(schema);
  const cases = [
    ...reports,
    ...Object.keys(good).map((k) => change((r) => delete r[k])),
    ...Object.keys(good).map((k) => change((r) => { r[k] = 7.5; })),
    ...Object.keys(good.items[0]).map((k) => change((r) => { r.items[0][k] = null; })),
    ...Object.keys(good.items[0]).map((k) => change((r) => { r.items[0][k] = ''; })),
    change((r) => { r.extra = 1; }), change((r) => { r.items[0].contact = 'x'; }), change((r) => { r.period.start = '2026-02-30'; }), change((r) => { r.version = 0; }), change((r) => { r.items[0].sources[0].url = 'http://x.com'; }), change((r) => { r.items[0].platforms = ['MySpace']; }), change((r) => { r.items = Array(61).fill(r.items[0]); }), [], null, 'text',
  ];
  let refused = 0;
  for (const c of cases) {
    const mine = schemaErrors(c, schema).length === 0;
    assert.equal(mine, full(c), JSON.stringify(c)?.slice(0, 120) + JSON.stringify(full.errors));
    if (!mine) refused++;
  }
  assert.ok(refused > 30 && refused < cases.length);
});

test('what a schema can’t say is checked too', () => {
  assert.match(problems(change((r) => { delete r.items[0].sources; })), /needs at least one source/);
  assert.match(problems(change((r) => { r.items[0].nature = 'prediction'; })), /needs a confidence/);
  assert.match(problems(change((r) => { r.items[0].nature = 'suggestion'; })), /observed or a prediction/);
  assert.match(problems(change((r) => { r.items[1].key = r.items[0].key; })), /same key/);
  assert.match(problems(change((r) => { r.period.end = '2026-01-01'; })), /ends before/);
  assert.match(problems(change((r) => { r.period = { start: '2026-01-01', end: '2026-01-31' }; })), /too long for a weekly/);
  assert.match(problems(change((r) => { r.version = 2; })), /changeNote/);
  assert.match(problems(change((r) => { r.summary = 'This one still says [[ write the summary ]] here.'; })), /blanks/);
  assert.match(problems(change((r) => { r.items[0].description = 'Write to someone@brand.com about it'; })), /email address/);
  assert.equal(problems(change((r) => { r.summary = 'Esto sirve para todo lo que se pueda grabar en casa.'; })), '');
  const soft = checkReport(change((r) => { r.figuresChecked = false; r.items[0].commercial = 'Guaranteed deals, with our margin'; }), schema);
  assert.equal(soft.errors.length, 0);
  assert.equal(soft.warnings.length, 3);
});

test('the checksum depends on the content, not on the order it’s written in', async () => {
  const shuffled = Object.fromEntries(Object.entries(good).reverse());
  assert.equal(await checksumOf(shuffled), await checksumOf(good));
  assert.notEqual(await checksumOf({ ...good, title: 'Other' }), await checksumOf(good));
  assert.equal(identityOf(good), identityOf({ ...good, title: 'Other' }));
});

test('the list of public details is the same here and in the database', () => {
  const sql = fs.readFileSync(path.join(ROOT, 'supabase/migrations/20261223090300_manager_functions.sql'), 'utf8');
  for (const [name, fields] of Object.entries(PUBLIC_FIELDS)) {
    const source = name === 'creator' ? 'who' : `p -> '${name}'`;
    const found = sql.match(new RegExp(`only_keys\\(${source.replace(/[()>]/g, '\\$&')}, '\\{([^}]+)\\}'`));
    assert.equal(found?.[1], fields.join(','), name);
  }
  const statuses = fs.readFileSync(path.join(ROOT, 'supabase/migrations/20261223090000_tables.sql'), 'utf8').match(/status in \('researching'[\s\S]*?\)/)![0].match(/'(\w+)'/g)!.map((s) => s.slice(1, -1));
  assert.deepEqual(statuses, BRAND_STATUSES);
  for (const d of ALL) assert.deepEqual(leaksIn(d.snapshot), []);
  assert.deepEqual(leaksIn({ brands: [{ id: '1', notes: 'x', events: [{ amount: 1 }] }], contacts: [] }), ['brands: notes', 'contacts', 'brand history: amount']);
});
