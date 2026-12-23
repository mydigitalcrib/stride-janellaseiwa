// Fills a local database with sample portals, through the same functions Stride OS uses. Never run it against the real project.
import type { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';
import { checksumOf } from '../../contract/contract.js';
import { asRole, type Claims } from '../local/db.ts';
import { hashPassword } from '../local/gateway.ts';
import { reportPdf } from '../reports/pdf.ts';
import { day } from './dates.ts';
import type { english } from './english.ts';
import type { spanish } from './spanish.ts';

/** Only for the made-up accounts on this computer. */
export const DEMO_PASSWORD = 'demo-portal-only';
export type Sample = ReturnType<typeof english> | ReturnType<typeof spanish>;
const MANAGER: Claims = { role: 'service_role' };

export async function call(db: PGlite, who: Claims, fn: string, args: [unknown, string][]): Promise<any> {
  return asRole(db, who, async (tx) => (await tx.query<any>(`select public.${fn}(${args.map(([, type], i) => `$${i + 1}::${type}`).join(', ')}) as r`, args.map(([v]) => v))).rows[0].r);
}

export async function seed(db: PGlite, samples: Sample[], filesDir?: string) {
  const made: Record<string, { creatorId: string; users: Record<string, string> }> = {};
  for (const demo of samples) {
    const { slug } = demo.snapshot.creator;
    const { creator_id: creatorId } = await call(db, MANAGER, 'portal_publish', [[demo.snapshot, 'jsonb']]);
    const users: Record<string, string> = {};
    for (const person of demo.people) {
      const { rows } = await db.query<{ id: string }>('insert into auth.users (email, encrypted_password, raw_user_meta_data) values ($1, $2, $3) returning id', [person.email, hashPassword(DEMO_PASSWORD), { name: person.name }]);
      users[person.name] = rows[0].id;
      await call(db, MANAGER, 'portal_add_member', [[slug, 'text'], [rows[0].id, 'uuid'], [person.name, 'text'], [person.language, 'text']]);
    }
    for (const report of demo.reports) {
      const file = `${creatorId}/reports/${report.type}-${report.period.start}-v${report.version}.pdf`;
      if (filesDir) {
        fs.mkdirSync(path.dirname(path.join(filesDir, file)), { recursive: true });
        fs.writeFileSync(path.join(filesDir, file), await reportPdf(report));
      }
      await db.query(`insert into storage.objects (bucket_id, name) values ('portal', $1)`, [file]);
      await call(db, MANAGER, 'portal_publish_report', [[{ creator: slug, report, checksum: await checksumOf(report), pdf_path: file }, 'jsonb']]);
      // Only in the demo: each one published on its own Friday, instead of all of them today.
      const on = report.type === 'weekly' ? day(report.version, report.period.end) : day(-2);
      await db.query(`update public.reports set published_at = $1 where creator_id = $2 and type = $3 and period_start = $4 and version = $5`, [`${on}T09:00:00Z`, creatorId, report.type, report.period.start, report.version]);
    }
    const me: Claims = { sub: Object.values(users)[0], role: 'authenticated' };
    const seriesOf = (key: string, back: number) => {
      const weekly = demo.reports.filter((r) => r.type === 'weekly' && r.items.some((i) => i.key === key)).map((r) => `weekly:${r.period.start}`);
      return [...new Set(weekly)].sort().at(-1 - Math.min(back, new Set(weekly).size - 1))!;
    };
    for (const [key, back, state] of demo.activity.states) await call(db, me, 'set_idea_state', [[creatorId, 'uuid'], [seriesOf(key, back), 'text'], [key, 'text'], [state, 'text']]);
    const [subject, key, body] = demo.activity.comment;
    await call(db, me, 'add_comment', [[creatorId, 'uuid'], [subject, 'text'], [`${seriesOf(key, 0)}#${key}`, 'text'], [body, 'text']]);
    // The older reports have been read; the newest one is still new.
    for (const series of [...new Set(demo.reports.filter((r) => r.type === 'weekly').map((r) => `weekly:${r.period.start}`))].sort().slice(0, -1))
      await call(db, me, 'mark_report', [[creatorId, 'uuid'], [series, 'text'], [true, 'boolean'], [false, 'boolean']]);
    made[slug] = { creatorId, users };
  }
  return made;
}
