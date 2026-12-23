// The database and the private files on this computer, with this site's sample portal. `npm run dev` starts it together with the site.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { demo } from '../../site/demo.ts';
import { DEMO_PASSWORD, seed, type Sample } from '../demo/seed.ts';
import { openDb } from './db.ts';
import { gateway, LOCAL_PUBLISHABLE_KEY } from './gateway.ts';

export const LOCAL = path.resolve(import.meta.dirname, '..', '..', '.local');
/** Not a real key: it only opens the made-up database on this computer. */
export const LOCAL_SECRET = 'sb_secret_local';
export const BACKEND_PORT = Number(process.env.BYB_BACKEND_PORT) || 5221;

export async function startBackend({ fresh = false, dir = LOCAL, port = BACKEND_PORT, samples = [demo] as Sample[] } = {}) {
  if (fresh) fs.rmSync(dir, { recursive: true, force: true });
  const filesDir = path.join(dir, 'files');
  fs.mkdirSync(filesDir, { recursive: true });
  const db = await openDb(path.join(dir, 'db'));
  const { rows } = await db.query<{ n: number }>('select count(*)::int as n from public.creators');
  if (!rows[0].n) await seed(db, samples, filesDir);
  const server = gateway(db, { filesDir, secretKey: LOCAL_SECRET, jwtSecret: 'only-for-this-computer' });
  await new Promise<void>((done, no) => { server.once('error', no); server.listen(port, '127.0.0.1', done); });
  return {
    url: `http://127.0.0.1:${port}`,
    env: {
      VITE_SUPABASE_URL: `http://127.0.0.1:${port}`,
      VITE_SUPABASE_PUBLISHABLE_KEY: LOCAL_PUBLISHABLE_KEY,
      VITE_LOCAL_ACCOUNTS: JSON.stringify(samples.flatMap((d) => d.people.map((p) => ({ name: p.name, email: p.email, password: DEMO_PASSWORD })))),
    },
    async close() {
      server.closeAllConnections();
      server.close();
      await db.close();
    },
  };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await startBackend({ fresh: process.argv.includes('--fresh') });
  console.log(`Local database with invented data: ${url}`);
}
