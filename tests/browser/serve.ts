// The finished site, as Cloudflare Pages would serve it (same files, same security headers), with a made-up database behind it.
// node serve.ts <port>: with the two invented creators. The computer tests and the phone tests each start their own, so they can run at the same time.
// node serve.ts <port> own: this creator's site, with their sample portal and somebody else in the same database.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { build } from 'vite';
import { demo } from '../../site/demo.ts';
import { noravale, SAMPLES } from '../../tools/demo/samples.ts';
import { LOCAL_PUBLISHABLE_KEY } from '../../tools/local/gateway.ts';
import { startBackend } from '../../tools/local/server.ts';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain' };

/** The rules of public/_headers that apply to an address. */
function headersFor(file: string) {
  const rules: Record<string, string> = {};
  let applies = false;
  for (const line of fs.readFileSync(path.join(ROOT, 'public/_headers'), 'utf8').split('\n')) {
    if (/^\S/.test(line)) applies = new RegExp(`^${line.trim().replace(/\*/g, '.*')}$`).test(file);
    else if (applies && line.trim().startsWith('! ')) delete rules[line.trim().slice(2)];
    else if (applies && line.trim()) { const at = line.indexOf(':'); rules[line.slice(0, at).trim()] = line.slice(at + 1).trim(); }
  }
  return rules;
}

const port = Number(process.argv[2]);
const own = process.argv[3] === 'own';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'byb-browser-'));
const backend = await startBackend({ dir, port: port + 10, samples: own ? [demo, noravale] : SAMPLES });
Object.assign(process.env, backend.env, { VITE_SUPABASE_URL: `http://127.0.0.1:${port}`, VITE_SUPABASE_PUBLISHABLE_KEY: LOCAL_PUBLISHABLE_KEY, VITE_LOCAL_ACCOUNTS: '' });
if (!own) process.env.BYB_ANY_CREATOR = '1'; // before Vite reads its settings
const out = path.join(ROOT, '.test-output', `site-${port}`);
await build({ root: ROOT, build: { outDir: out, emptyOutDir: true }, logLevel: 'error' });
http.createServer((req, res) => {
  const url = new URL(req.url!, 'http://localhost');
  if (/^\/(auth|rest|storage)\/v1\//.test(url.pathname)) {
    const to = http.request({ port: port + 10, host: '127.0.0.1', path: req.url, method: req.method, headers: req.headers }, (from) => { res.writeHead(from.statusCode!, from.headers); from.pipe(res); });
    to.on('error', () => res.destroy());
    return void req.pipe(to);
  }
  let file = path.join(out, path.normalize(url.pathname));
  // Pages without a 404.html answers every unknown address with index.html.
  if (!file.startsWith(out) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(out, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', ...headersFor(url.pathname) });
  fs.createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1');
console.log('ready');
