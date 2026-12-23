// Takes the common code of the portal to another creator's folder. What belongs to a creator is never copied: site/ and public/creators/.
//   npm run share-code -- "C:\path\to\another\portal"            copies what changed, and removes what's gone from here
//   npm run share-code -- "C:\path\to\another\portal" --check     changes nothing; says which files are different
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const here = path.resolve(import.meta.dirname, '..');
const [target, flag] = process.argv.slice(2);
const there = path.resolve(target || '');
if (!target || there === here || !fs.existsSync(path.join(there, 'site', 'site.ts'))) throw new Error('Give the folder of another creator’s portal, for example: npm run share-code -- "C:\\Users\\me\\another-portal"');

const git = (at, ...args) => execFileSync('git', args, { cwd: at, encoding: 'utf8' });
const common = (at) => git(at, 'ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0').filter((f) => f && !/^(site|public\/creators)\//.test(f) && fs.existsSync(path.join(at, f)));
const read = (at, f) => fs.readFileSync(path.join(at, f));
const mine = common(here);
const changed = mine.filter((f) => !fs.existsSync(path.join(there, f)) || !read(here, f).equals(read(there, f)));
const gone = common(there).filter((f) => !mine.includes(f));

if (flag === '--check') {
  console.log(changed.length + gone.length ? `Different: ${[...changed, ...gone].join(', ')}` : 'The common code is the same in both.');
  process.exit(changed.length + gone.length ? 1 : 0);
}
// Work somebody hasn't saved there is never written over.
if (git(there, 'status', '--porcelain').trim()) throw new Error('That folder has changes that aren’t committed. Commit them first.');
for (const f of changed) {
  fs.mkdirSync(path.dirname(path.join(there, f)), { recursive: true });
  fs.copyFileSync(path.join(here, f), path.join(there, f));
}
for (const f of gone) fs.rmSync(path.join(there, f));
console.log(`${changed.length} files copied, ${gone.length} removed. Now run the checks in ${there}`);
