// Takes what Stride OS shares with the portal to its folder: the contract, and the preview build it shows before publishing.
//   npm run copy-to-os -- "C:\path\to\os-stride-ai"            builds the preview and copies both
//   npm run copy-to-os -- "C:\path\to\os-stride-ai" --check     changes nothing; says whether the contract is the same on both sides
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const here = path.resolve(import.meta.dirname, '..');
const [target, flag] = process.argv.slice(2);
const app = path.join(target || '', 'stride-talent-workspace');
if (!target || !fs.existsSync(path.join(app, 'src', 'portals'))) throw new Error('Give the folder of os-stride-ai, for example: npm run copy-to-os -- "C:\\Users\\me\\os-stride-ai"');

const shared = ['contract.js', 'trend-report.schema.json'];
const text = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const other = shared.filter((name) => text(path.join(here, 'contract', name)) !== text(path.join(app, 'src', 'portals', 'contract', name)));
if (flag === '--check') {
  console.log(other.length ? `Different on each side: ${other.join(', ')}` : 'The contract is the same on both sides.');
  process.exit(other.length ? 1 : 0);
}
execSync('npm run build:preview', { cwd: here, stdio: 'inherit' });
for (const name of shared) fs.writeFileSync(path.join(app, 'src', 'portals', 'contract', name), text(path.join(here, 'contract', name)));
const preview = path.join(app, 'portal-preview');
// Only ever holds this build, and the pictures that come with each creator's site: those of the other sites stay.
for (const name of fs.existsSync(preview) ? fs.readdirSync(preview) : []) if (name !== 'creators') fs.rmSync(path.join(preview, name), { recursive: true, force: true });
fs.cpSync(path.join(here, 'dist-preview'), preview, { recursive: true, filter: (file) => !/(_headers|robots\.txt)$/.test(file) });
fs.writeFileSync(path.join(preview, 'README.txt'), 'Built from the portal (branch behind-your-brand) with "npm run copy-to-os". Don\'t edit it here.\n');
console.log(`Copied the contract and the preview to ${app}`);
