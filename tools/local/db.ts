// A real Postgres (PGlite: the same engine, compiled to run inside Node) with the real migrations on top.
import { PGlite, type Transaction } from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const MIGRATIONS = path.join(ROOT, 'supabase', 'migrations');
export const migrationFiles = () => fs.readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort();

export type Role = 'anon' | 'authenticated' | 'service_role';
export interface Claims { sub?: string; role: Role }

/** dir: where to keep the data; without it everything lives in memory. */
export async function openDb(dir?: string): Promise<PGlite> {
  const db = await PGlite.create(dir ? { dataDir: dir } : {});
  const { rows } = await db.query<{ ready: boolean }>(`select exists (select 1 from pg_namespace where nspname = 'auth') as ready`);
  if (!rows[0].ready) {
    await db.exec(fs.readFileSync(path.join(import.meta.dirname, 'supabase-shim.sql'), 'utf8'));
    for (const file of migrationFiles()) {
      try {
        await db.exec(fs.readFileSync(path.join(MIGRATIONS, file), 'utf8'));
      } catch (error) {
        throw new Error(`${file}: ${(error as Error).message}`, { cause: error });
      }
    }
  }
  await db.exec(`set timezone to 'UTC'`);
  return db;
}

/** Runs work the way Supabase's API does: one transaction, with the role and the claims of whoever is asking. */
export const asRole = <T>(db: PGlite, claims: Claims, work: (tx: Transaction) => Promise<T>): Promise<T> =>
  db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
    await tx.exec(`set local role ${claims.role}`);
    return work(tx);
  }) as Promise<T>;
