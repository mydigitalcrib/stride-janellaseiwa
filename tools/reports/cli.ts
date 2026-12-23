// Makes and checks report files. Used by Claude, Codex or Michelle on her computer; it publishes nothing.
//   npm run report -- check <report.json>
//   npm run report -- from-yaml <issue.yaml> --creator noravale [--language en] [--out <folder>]
//   npm run report -- from-pdf <report.pdf> --creator noravale --type weekly --start 2026-12-11 --end 2026-12-17 [--title "…"] [--summary "…"] [--out <folder>]
//   npm run report -- pdf <report.json>
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { checkReport, checksumOf, identityOf } from '../../contract/contract.js';
import { reportFromPdf } from './from-pdf.ts';
import { reportFromYaml } from './from-yaml.ts';
import { reportPdf } from './pdf.ts';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'contract', 'trend-report.schema.json'), 'utf8'));
const { positionals: [command, file], values: v } = parseArgs({ allowPositionals: true, options: { creator: { type: 'string' }, type: { type: 'string' }, start: { type: 'string' }, end: { type: 'string' }, title: { type: 'string' }, summary: { type: 'string' }, language: { type: 'string' }, out: { type: 'string' } } });

const stop = (message: string): never => {
  console.error(message);
  process.exit(1);
};
/** One name for each report and version, so the JSON and its PDF stay together. */
export const fileNameOf = (r: any) => `${r.creator}.${r.type}.${r.period.start}.v${r.version}`;
async function tell(report: any) {
  const { errors, warnings } = checkReport(report, schema);
  for (const w of warnings) console.log(`  look at: ${w.at} ${w.message}`);
  if (errors.length) stop(`Not ready:\n${errors.map((e) => `  ${e.at} ${e.message}`).join('\n')}`);
  console.log(`Ready: ${identityOf(report)}, ${report.items.length} trends and ideas. ${(await checksumOf(report)).slice(0, 12)}`);
}
function save(report: any, pdf?: Uint8Array) {
  const dir = path.resolve(v.out || path.join(ROOT, 'inbox'));
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, fileNameOf(report));
  if (fs.existsSync(`${target}.json`)) stop(`${target}.json is already there. Nothing was replaced: move it, or give this one the next version number.`);
  fs.writeFileSync(`${target}.json`, `${JSON.stringify(report, null, 2)}\n`);
  if (pdf) fs.writeFileSync(`${target}.pdf`, pdf);
  console.log(`Saved ${target}.json${pdf ? ' and its PDF' : ''}`);
}

if (!command || !file) stop('Say what to do: check, from-yaml, from-pdf or pdf, and the file.');
if (!fs.existsSync(file)) stop(`There is no file ${file}`);
if (command === 'check') await tell(JSON.parse(fs.readFileSync(file, 'utf8')));
else if (command === 'pdf') {
  const report = JSON.parse(fs.readFileSync(file, 'utf8'));
  await tell(report);
  const target = file.replace(/\.json$/, '.pdf');
  if (fs.existsSync(target)) stop(`${target} is already there. Nothing was replaced.`);
  fs.writeFileSync(target, await reportPdf(report));
  console.log(`Saved ${target}`);
} else if (command === 'from-yaml') {
  if (!v.creator) stop('Say who it’s for: --creator noravale');
  const report = reportFromYaml(fs.readFileSync(file, 'utf8'), { creator: v.creator!, language: v.language });
  await tell(report);
  save(report);
} else if (command === 'from-pdf') {
  if (!v.creator || !v.type || !v.start || !v.end) stop('A PDF needs --creator, --type, --start and --end.');
  const bytes = new Uint8Array(fs.readFileSync(file));
  const { report, pages } = await reportFromPdf(bytes.slice(), { creator: v.creator!, type: v.type!, start: v.start!, end: v.end!, title: v.title, language: v.language, summary: v.summary });
  console.log(`${pages} pages, ${report.sections.length} parts of text.`);
  await tell(report);
  save(report, bytes);
} else stop(`“${command}” isn’t something this can do.`);
