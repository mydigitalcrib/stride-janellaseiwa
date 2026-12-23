// Looks at everything Git would upload and stops if something private is there. Run it before every commit and push. This repository is public.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8', maxBuffer: 2 ** 26 }).split('\0').filter((f) => f && fs.existsSync(f));
const PATHS = /(^|\/)(workspace-data|inbox|portal-reports|exports|private|notes|node_modules|dist|\.local)\/|(^|\/)(workspace[^/]*\.json|connection\.json|\.env(\.(?!example$).*)?|\.npmrc)$|\.(pdf|docx?|pptx?|xlsx?|csv|zip|bak|sqlite\d?|db|log|pem|key|p12|pfx|har)$/i;
const TEXT = [
  ['a GitHub token', /\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_\w{40,}/],
  ['an API key', /\bsk-[A-Za-z0-9_-]{20,}|\bAKIA[0-9A-Z]{16}\b|\bAIza[\w-]{35}/],
  ['a Supabase key', /\bsb_(secret|publishable)_(?!local\b|only_for_tests\b)[A-Za-z0-9_-]{16,}/],
  ['a signed session or an old Supabase key', /\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\./],
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['a saved workspace', /"stride-talent-workspace:v1"\s*:/],
  // Only made-up addresses (…@demo.test, …@brand.com, example.com).
  ['an email address', /[\w.+-]+@(?!demo\.test|brand\.com|example\.com|users\.noreply|anthropic\.com|\d)[\w-]+\.(com|net|org|co|io|es|uk|me)\b/i],
];
const found = [];
for (const file of files) {
  if (PATHS.test(file)) found.push(`${file}: this kind of file is private`);
  if (/\.(png|webp|woff2?)$/i.test(file) || file === 'package-lock.json') continue;
  const text = fs.readFileSync(file, 'utf8');
  for (const [what, pattern] of TEXT) {
    const hit = text.match(pattern);
    if (hit) found.push(`${file}: looks like ${what} (${hit[0].slice(0, 12)}…)`);
  }
}
console.log(found.length ? `STOP. Don't commit or push:\n- ${found.join('\n- ')}` : `${files.length} files checked, nothing private found by the rules.`);
process.exitCode = found.length ? 1 : 0;
