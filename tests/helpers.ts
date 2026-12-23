import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { openDb } from '../tools/local/db.ts';
import { LOCAL_PUBLISHABLE_KEY, gateway } from '../tools/local/gateway.ts';
import { SAMPLES } from '../tools/demo/samples.ts';
import { DEMO_PASSWORD, seed } from '../tools/demo/seed.ts';

export const SECRET = 'sb_secret_only_for_tests';
export const client = (url: string, key: string): SupabaseClient => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

/** A whole portal in memory: database, web address, private files, two creators and three people. */
export async function world() {
  const filesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'byb-'));
  const db = await openDb();
  const made = await seed(db, SAMPLES, filesDir);
  const server = gateway(db, { filesDir, secretKey: SECRET });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const signIn = async (email: string, password = DEMO_PASSWORD) => {
    const c = client(url, LOCAL_PUBLISHABLE_KEY);
    const { data, error } = await c.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return Object.assign(c, { token: data.session!.access_token, userId: data.user!.id });
  };
  return {
    db, url, made, signIn, key: LOCAL_PUBLISHABLE_KEY,
    visitor: client(url, LOCAL_PUBLISHABLE_KEY),
    manager: client(url, SECRET),
    async close() {
      server.closeAllConnections();
      server.close();
      await db.close();
      fs.rmSync(filesDir, { recursive: true, force: true });
    },
  };
}
export type World = Awaited<ReturnType<typeof world>>;
export const rows = async (q: PromiseLike<{ data: any; error: any }>) => {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
};
export const refusal = async (q: PromiseLike<{ data: any; error: any }>) => (await q).error?.message as string | undefined;
