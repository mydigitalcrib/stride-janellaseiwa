// One creator trying to reach another creator's portal, through every door: the app's own requests, changed addresses, direct
// requests to the database, other people's files, and forged or old sessions.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { solyteo } from '../tools/demo/samples.ts';
import { refusal, rows, world, type World } from './helpers.ts';

const READABLE = ['creators', 'memberships', 'brand_updates', 'brand_events', 'opportunities', 'opportunity_responses', 'reports', 'report_items', 'idea_feedback', 'report_marks', 'goals', 'goal_months', 'meetings', 'action_items', 'documents', 'comments', 'notifications'];
const MANAGER_ONLY = ['audit_log', 'sync_runs'];
const REPORT_COLUMNS = 'id,creator_id,series,version,status,pdf_path';
const cols = (t: string) => (t === 'reports' ? REPORT_COLUMNS : '*');
const owner = (t: string) => (t === 'creators' ? 'id' : 'creator_id');

let w: World;
let mine: string;
let theirs: string;
let nora: Awaited<ReturnType<World['signIn']>>;
before(async () => {
  w = await world();
  mine = w.made.noravale.creatorId;
  theirs = w.made.solyteo.creatorId;
  nora = await w.signIn('nora@demo.test');
});
after(() => w.close());
/** Everything in the database that isn't hers, as one text: it must be the same after every attempt. */
const snapshotOf = async (id: string) => {
  const out: Record<string, unknown> = {};
  for (const t of READABLE) out[t] = (await w.db.query(`select * from public.${t} where ${owner(t)} = $1 order by 1, 2, 3`, [id])).rows;
  return JSON.stringify(out);
};

describe('reading', () => {
  test('a visitor who isn’t signed in sees nothing at all', async () => {
    for (const t of [...READABLE, ...MANAGER_ONLY]) assert.ok(await refusal(w.visitor.from(t).select('*')), t);
    for (const fn of ['my_access', 'portal_overview', 'publish_due_reports']) assert.ok(await refusal(w.visitor.rpc(fn)), fn);
  });
  test('each table gives a creator only their own rows, and all of them', async () => {
    for (const t of READABLE) {
      const seen = await rows(nora.from(t).select(cols(t)));
      assert.ok(seen.every((r: any) => r[owner(t)] === mine), t);
      if (['memberships', 'opportunity_responses', 'goal_months'].includes(t)) continue;
      const { rows: real } = await w.db.query<{ n: number }>(`select count(*)::int as n from public.${t} where ${owner(t)} = $1`, [mine]);
      assert.equal(seen.length, real[0].n, t);
      assert.ok(real[0].n > 0, `${t} has something to test with`);
    }
  });
  test('asking for the other portal by its id gives nothing', async () => {
    for (const t of READABLE) assert.deepEqual(await rows(nora.from(t).select(cols(t)).eq(owner(t), theirs)), [], t);
    for (const [table, id] of [['brand_updates', solyteo.snapshot.brands[0].id], ['opportunities', solyteo.snapshot.opportunities[0].id], ['goals', solyteo.snapshot.goals[0].id], ['meetings', solyteo.snapshot.meetings[0].id]])
      assert.deepEqual(await rows(nora.from(table).select('*').eq('id', id)), [], table);
  });
  test('the manager’s records and the queue’s details stay closed', async () => {
    for (const t of MANAGER_ONLY) assert.ok(await refusal(nora.from(t).select('*')), t);
    assert.ok(await refusal(nora.from('reports').select('last_error')));
    assert.ok(await refusal(nora.from('reports').select('*')));
  });
  test('in a couple, each person has their own preferences and the same portal', async () => {
    const [sol, teo] = [await w.signIn('sol@demo.test'), await w.signIn('teo@demo.test')];
    const [a, j] = [await rows(sol.from('memberships').select('*')), await rows(teo.from('memberships').select('*'))];
    assert.deepEqual([a.length, a[0].language, j.length, j[0].language], [1, 'es', 1, 'en']);
    assert.equal((await rows(sol.from('brand_updates').select('id'))).length, (await rows(teo.from('brand_updates').select('id'))).length);
  });
});

describe('changing', () => {
  test('nothing can be written straight to a table, not even one’s own', async () => {
    const [before1, before2] = [await snapshotOf(theirs), await snapshotOf(mine)];
    for (const t of [...READABLE, ...MANAGER_ONLY]) {
      const key = t === 'creators' ? 'id' : 'creator_id';
      for (const id of [mine, theirs]) {
        assert.ok(await refusal(nora.from(t).insert({ [key]: id } as any)), `insert ${t}`);
        assert.ok(await refusal(nora.from(t).update({ [key]: mine } as any).eq(key, id)), `update ${t}`);
        assert.ok(await refusal(nora.from(t).delete().eq(key, id)), `delete ${t}`);
      }
    }
    assert.equal(await snapshotOf(theirs), before1);
    assert.equal(await snapshotOf(mine), before2);
  });
  test('every action refuses the other portal, and changes nothing there', async () => {
    const before = await snapshotOf(theirs);
    const s = solyteo.snapshot;
    const series = `weekly:${solyteo.reports[1].period.start}`;
    const tries: [string, Record<string, unknown>][] = [
      ['set_my_preferences', { p_creator: theirs, p_language: 'en' }],
      ['see_notifications', { p_creator: theirs }],
      ['mark_report', { p_creator: theirs, p_series: series, p_read: true }],
      ['set_idea_state', { p_creator: theirs, p_series: series, p_key: 'batalla-de-rimas', p_state: 'not_for_me' }],
      ['add_comment', { p_creator: theirs, p_subject: 'brand', p_subject_id: s.brands[0].id, p_body: 'hello' }],
      ['respond_to_opportunity', { p_creator: theirs, p_opportunity: s.opportunities[0].id, p_answer: 'interested' }],
      ['save_reflection', { p_creator: theirs, p_month: s.goals[0].month, p_text: 'x' }],
      ['update_my_goal', { p_goal: s.goals.find((g) => g.owner === 'creator')!.id, p_done: true }],
      ['tick_action', { p_action: s.actions[0].id, p_done: true }],
      // Her own portal's id with somebody else's record.
      ['respond_to_opportunity', { p_creator: mine, p_opportunity: s.opportunities[0].id, p_answer: 'interested' }],
      ['add_comment', { p_creator: mine, p_subject: 'brand', p_subject_id: s.brands[0].id, p_body: 'hello' }],
      ['set_idea_state', { p_creator: mine, p_series: series, p_key: 'batalla-de-rimas', p_state: 'saved' }],
    ];
    for (const [fn, args] of tries) assert.ok(await refusal(nora.rpc(fn, args)), `${fn} ${JSON.stringify(args)}`);
    assert.equal(await snapshotOf(theirs), before);
  });
  test('a creator can’t move the manager’s goals or tick the manager’s actions', async () => {
    const goals = await rows(nora.from('goals').select('id,owner'));
    const actions = await rows(nora.from('action_items').select('id,owner'));
    assert.ok(await refusal(nora.rpc('update_my_goal', { p_goal: goals.find((g: any) => g.owner === 'manager').id, p_done: true })));
    assert.ok(await refusal(nora.rpc('tick_action', { p_action: actions.find((a: any) => a.owner === 'manager').id, p_done: false })));
  });
  test('the manager’s functions are closed to creators', async () => {
    const { rows: fns } = await w.db.query<{ proname: string; args: string[] }>(`select proname, proargnames as args from pg_proc p join pg_namespace n on n.oid = pronamespace where nspname = 'public' and (proname like 'portal\\_%' or proname = 'publish_due_reports')`);
    assert.ok(fns.length >= 13);
    for (const { proname, args } of fns) assert.match((await refusal(nora.rpc(proname, Object.fromEntries((args || []).map((a) => [a, null]))))) || '', /permission denied/, proname);
  });
});

describe('private files', () => {
  const pdfOf = async (slug: 'noravale' | 'solyteo') => (await w.db.query<{ pdf_path: string }>(`select pdf_path from reports where creator_id = $1 and status = 'published' limit 1`, [w.made[slug].creatorId])).rows[0].pdf_path;
  test('her own report opens with a link; the other portal’s doesn’t', async () => {
    const { data } = await nora.storage.from('portal').createSignedUrl(await pdfOf('noravale'), 60);
    const file = await fetch(data!.signedUrl);
    assert.equal(file.status, 200);
    assert.equal(Buffer.from(await file.arrayBuffer()).subarray(0, 4).toString(), '%PDF');
    const other = await pdfOf('solyteo');
    assert.ok((await nora.storage.from('portal').createSignedUrl(other, 60)).error);
    assert.ok((await nora.storage.from('portal').download(other)).error);
    // Her link, with the other file's name in it.
    assert.notEqual((await fetch(data!.signedUrl.replace(await pdfOf('noravale'), other))).status, 200);
    assert.notEqual((await fetch(`${w.url}/storage/v1/object/public/portal/${other}`)).status, 200);
    assert.notEqual((await fetch(`${w.url}/storage/v1/object/portal/${mine}/../${other}`, { headers: { apikey: w.key, authorization: `Bearer ${nora.token}` } })).status, 200);
  });
  test('listing shows only her own files, and she can’t upload', async () => {
    const list = await (await fetch(`${w.url}/storage/v1/object/list/portal`, { method: 'POST', body: '{"prefix":""}', headers: { apikey: w.key, authorization: `Bearer ${nora.token}` } })).json();
    assert.ok(list.length > 0 && list.every((f: any) => f.name.startsWith(mine)));
    assert.ok((await nora.storage.from('portal').upload(`${mine}/reports/new.pdf`, Buffer.from('x'))).error);
  });
});

describe('sessions', () => {
  const ask = (token: string) => fetch(`${w.url}/rest/v1/creators?select=slug`, { headers: { apikey: w.key, authorization: `Bearer ${token}` } });
  test('a changed or unsigned session is refused', async () => {
    const [head, body, mark] = nora.token.split('.');
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
    const forged = Buffer.from(JSON.stringify({ ...claims, sub: w.made.solyteo.users.Sol })).toString('base64url');
    const asManager = Buffer.from(JSON.stringify({ ...claims, role: 'service_role' })).toString('base64url');
    const none = Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url');
    for (const token of [`${head}.${forged}.${mark}`, `${head}.${asManager}.${mark}`, `${none}.${forged}.`, `${none}.${forged}.${mark}`, 'x.y.z']) assert.equal((await ask(token)).status, 401, token.slice(0, 20));
    assert.equal((await ask(nora.token)).status, 200);
  });
  test('nobody can sign up by themselves, and a wrong password doesn’t say what was wrong', async () => {
    assert.ok((await w.visitor.auth.signUp({ email: 'new@demo.test', password: 'long-enough-password' })).error);
    const wrong = await w.visitor.auth.signInWithPassword({ email: 'nora@demo.test', password: 'nope' });
    const unknown = await w.visitor.auth.signInWithPassword({ email: 'nobody@demo.test', password: 'nope' });
    assert.equal(wrong.error!.message, unknown.error!.message);
  });
});

describe('taking access away works at once, with the session still open', () => {
  test('pausing a portal', async () => {
    await rows(w.manager.rpc('portal_set_status', { p_slug: 'noravale', p_status: 'paused' }));
    assert.equal(await rows(nora.rpc('my_access')), 'paused');
    for (const t of READABLE) assert.deepEqual(await rows(nora.from(t).select(cols(t))), [], t);
    assert.ok(await refusal(nora.rpc('see_notifications', { p_creator: mine })));
    await rows(w.manager.rpc('portal_set_status', { p_slug: 'noravale', p_status: 'active' }));
    assert.equal((await rows(nora.from('creators').select('*'))).length, 1);
  });
  test('removing one person of a couple leaves the other in', async () => {
    const [sol, teo] = [await w.signIn('sol@demo.test'), await w.signIn('teo@demo.test')];
    await rows(w.manager.rpc('portal_revoke_member', { p_slug: 'solyteo', p_user: teo.userId }));
    assert.equal(await rows(teo.rpc('my_access')), 'none');
    assert.deepEqual(await rows(teo.from('brand_updates').select('*')), []);
    assert.ok((await rows(sol.from('brand_updates').select('*'))).length > 0);
  });
  test('offboarding closes everything, and publishing stops too', async () => {
    const sol = await w.signIn('sol@demo.test');
    await rows(w.manager.rpc('portal_set_status', { p_slug: 'solyteo', p_status: 'offboarded' }));
    assert.deepEqual(await rows(sol.from('creators').select('*')), []);
    assert.equal(await rows(sol.rpc('my_access')), 'none');
    assert.match((await refusal(w.manager.rpc('portal_publish', { p: solyteo.snapshot }))) || '', /offboarded/);
  });
});

test('the rules cover every table and function, also ones added later', async () => {
  const open = await w.db.query(`select relname from pg_class c join pg_namespace n on n.oid = relnamespace where nspname = 'public' and relkind = 'r' and not relrowsecurity`);
  assert.deepEqual(open.rows, [], 'every table has Row Level Security');
  const writes = await w.db.query(`select tablename, cmd from pg_policies where schemaname in ('public', 'storage') and cmd <> 'SELECT'`);
  assert.deepEqual(writes.rows, [], 'no rule lets anybody write');
  const grants = await w.db.query(`select table_name, privilege_type, grantee from information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated') and privilege_type <> 'SELECT'`);
  assert.deepEqual(grants.rows, []);
  const callable = async (role: string) => (await w.db.query<{ f: string }>(`select proname as f from pg_proc p join pg_namespace n on n.oid = pronamespace where nspname in ('public', 'private') and has_function_privilege($1, p.oid, 'execute') order by 1`, [role])).rows.map((r) => r.f);
  assert.deepEqual(await callable('anon'), []);
  assert.deepEqual(await callable('authenticated'), ['add_comment', 'can_open_file', 'mark_report', 'my_access', 'my_creators', 'respond_to_opportunity', 'save_reflection', 'see_notifications', 'set_idea_state', 'set_my_preferences', 'tick_action', 'update_my_goal']);
  const loose = await w.db.query(`select proname from pg_proc p join pg_namespace n on n.oid = pronamespace where nspname in ('public', 'private') and prosecdef and not coalesce(proconfig @> array['search_path=""'], false)`);
  assert.deepEqual(loose.rows, [], 'every function that runs with more rights has a fixed search_path');
});
