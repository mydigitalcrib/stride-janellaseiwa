// npm run dev: the local database and the site, together. npm run dev:fresh starts the invented data again from zero.
import { createServer } from 'vite';
import { startBackend } from './server.ts';

const port = Number(process.env.PORT) || 5220;
const backend = await startBackend({ fresh: process.argv.includes('--fresh') });
Object.assign(process.env, backend.env);
const site = await createServer({ server: { port, strictPort: true, host: '127.0.0.1' } });
await site.listen();
console.log(`\nBehind Your Brand, with invented data: http://localhost:${port}\nSign in with the buttons under the form.\n`);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, async () => {
  await site.close();
  await backend.close();
  process.exit(0);
});
