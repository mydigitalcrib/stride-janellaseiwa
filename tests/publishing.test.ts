import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { checksumOf } from '../contract/contract.js';
import { noravale as noraDemo } from '../tools/demo/samples.ts';
import { refusal, rows, world, type World } from './helpers.ts';

let w: World;
let mine: string;
let nora: Awaited<ReturnType<World['signIn']>>;
before(async () => {
  w = await world();
  mine = w.made.noravale.creatorId;
  nora = await w.signIn('nora@demo.test');
});
after(() => w.close());
const copy = <T,>(x: T): T => structuredClone(x);
const publish = (p: unknown) => w.manager.rpc('portal_publish', { p });
const send = async (report: any, extra = {}) => w.manager.rpc('portal_publish_report', { p: { creator: 'noravale', report, checksum: await checksumOf(report), ...extra } });
const later = { ...copy(noraDemo.reports[3]), period: { start: '2027-02-05', end: '2027-02-11' }, title: 'A later week' };

test('a private detail sent by mistake stops the whole publication', async () => {
  for (const [where, key] of [['brands', 'notes'], ['brands', 'minimum'], ['brands', 'contact_email'], ['opportunities', 'commission'], ['goals', 'private'], ['meetings', 'attendees'], ['documents', 'path']] as const) {
    const s: any = copy(noraDemo.snapshot);
    s.creator.manager_note = 'This must not arrive';
    s[where][0][key] = 'secret';
    assert.match((await refusal(publish(s))) || '', new RegExp(`"${key}" can't be published`), `${where}.${key}`);
  }
  const s: any = copy(noraDemo.snapshot);
  s.brands[0].events[0].amount = 1;
  assert.match((await refusal(publish(s))) || '', /amount/);
  assert.notEqual((await rows(nora.from('creators').select('manager_note').single())).manager_note, 'This must not arrive');
});

test('what’s taken out of the snapshot disappears; what the creator wrote stays', async () => {
  const s: any = copy(noraDemo.snapshot);
  const goal = s.goals.find((g: any) => g.owner === 'creator');
  await rows(nora.rpc('update_my_goal', { p_goal: goal.id, p_progress: 2, p_done: true }));
  await rows(nora.rpc('respond_to_opportunity', { p_creator: mine, p_opportunity: s.opportunities[0].id, p_answer: 'different_rate', p_amount: 1100, p_currency: 'GBP', p_comment: 'Two rounds of changes?' }));
  const gone = s.brands.pop();
  goal.title = 'Try two carousels this month';
  s.opportunities.shift();
  await rows(publish(s));
  assert.deepEqual(await rows(nora.from('brand_updates').select('id').eq('id', gone.id)), []);
  assert.deepEqual(await rows(nora.from('brand_events').select('id').eq('brand_id', gone.id)), []);
  assert.deepEqual(await rows(nora.from('opportunities').select('id').eq('id', noraDemo.snapshot.opportunities[0].id)), []);
  const [g] = await rows(nora.from('goals').select('*').eq('id', goal.id));
  assert.deepEqual([g.title, g.progress, g.status], ['Try two carousels this month', 2, 'done']);
  const back = await rows(w.manager.rpc('portal_feedback', { p_slug: 'noravale' }));
  assert.deepEqual(back.responses.map((r: any) => [r.answer, r.suggested_amount, r.author_name]), [['different_rate', 1100, 'Nora']]);
  assert.equal(back.goals.find((x: any) => x.id === goal.id).progress, 2);
  assert.ok(back.ideas.length && back.comments.length && back.reads.length);
  assert.ok(!JSON.stringify(back).includes('user_id'));
  assert.deepEqual((await rows(w.manager.rpc('portal_feedback', { p_slug: 'noravale', p_since: back.at }))).responses, []);
  await rows(publish(noraDemo.snapshot));
});

test('an answer to an opportunity needs what it says, and only while it’s open', async () => {
  const [open, closed] = noraDemo.snapshot.opportunities;
  const answer = (id: string, p_answer: string, more = {}) => refusal(nora.rpc('respond_to_opportunity', { p_creator: mine, p_opportunity: id, p_answer, ...more }));
  assert.match((await answer(open.id, 'different_rate')) || '', /Add the rate/);
  assert.match((await answer(open.id, 'more_info')) || '', /Say what/);
  assert.match((await answer(closed.id, 'interested')) || '', /closed/);
  assert.ok(await answer(open.id, 'accepted'));
  assert.equal(await answer(open.id, 'interested'), undefined);
});

test('records that belong to another portal can’t be published into this one', async () => {
  const s: any = copy(noraDemo.snapshot);
  s.brands[0].id = (await w.db.query<{ id: string }>(`select id from brand_updates where creator_id <> $1 limit 1`, [mine])).rows[0].id;
  assert.match((await refusal(publish(s))) || '', /another portal/);
  const d: any = copy(noraDemo.snapshot);
  d.documents[0] = { id: d.documents[0].id, title: 'x', kind: 'brief', storage_path: `${w.made.solyteo.creatorId}/documents/x.pdf` };
  assert.match((await refusal(publish(d))) || '', /another portal/);
  const r = copy(later);
  assert.match((await refusal(send(r, { pdf_path: `${w.made.solyteo.creatorId}/reports/x.pdf` }))) || '', /another portal/);
});

test('the same report twice is one report; the same version with other content is refused', async () => {
  const first = await rows(send(later));
  assert.deepEqual([first.status, first.already], ['published', false]);
  const again = await rows(send(later));
  assert.deepEqual([again.id, again.already], [first.id, true]);
  assert.match((await refusal(send({ ...later, title: 'Changed' }))) || '', /next version number/);
  assert.match((await refusal(w.manager.rpc('portal_publish_report', { p: { creator: 'solyteo', report: later, checksum: 'x'.repeat(64) } }))) || '', /is for "noravale"/);
  const notices = await rows(nora.from('notifications').select('*').eq('kind', 'report').eq('title', later.title));
  assert.equal(notices.length, 1);
});

test('a new version replaces the old one, keeps it in the history and keeps the saved ideas', async () => {
  const series = 'weekly:2027-02-05';
  const key = later.items[0].key;
  await rows(nora.rpc('set_idea_state', { p_creator: mine, p_series: series, p_key: key, p_state: 'saved' }));
  await rows(nora.rpc('mark_report', { p_creator: mine, p_series: series, p_read: true, p_bookmarked: true }));
  const v2 = { ...copy(later), version: 2, changeNote: 'One source added.', items: later.items.slice(0, 3) };
  await rows(send(v2));
  const seen = await rows(nora.from('reports').select('version,status').eq('series', series).order('version'));
  assert.deepEqual(seen.map((r: any) => r.status), ['superseded', 'published']);
  assert.equal((await rows(nora.from('report_items').select('key').eq('series', series))).length, 3);
  assert.equal((await rows(nora.from('idea_feedback').select('state').eq('series', series).eq('item_key', key)))[0].state, 'saved');
  const [mark] = await rows(nora.from('report_marks').select('*').eq('series', series));
  assert.deepEqual([mark.read_version, mark.bookmarked], [1, true]);
  assert.match((await refusal(send({ ...copy(later), title: 'Late v1' }))) || '', /next version|newer version/);
});

test('a scheduled report stays hidden until its time, then the cloud’s schedule publishes it once', async () => {
  const report = { ...copy(later), period: { start: '2027-02-12', end: '2027-02-18' }, title: 'Friday morning' };
  const made = await rows(send(report, { publish_at: '2099-01-01T09:00:00Z' }));
  assert.equal(made.status, 'scheduled');
  assert.deepEqual(await rows(nora.from('reports').select('id').eq('id', made.id)), []);
  assert.deepEqual(await rows(w.manager.rpc('publish_due_reports')), { published: 0, failed: 0 });
  await w.db.query(`update reports set publish_at = now() - interval '1 minute' where id = $1`, [made.id]);
  assert.deepEqual(await rows(w.manager.rpc('publish_due_reports')), { published: 1, failed: 0 });
  assert.deepEqual(await rows(w.manager.rpc('publish_due_reports')), { published: 0, failed: 0 });
  assert.equal((await rows(nora.from('reports').select('id').eq('id', made.id))).length, 1);
});

test('a report that can’t be published is tried five times, says why, and doesn’t stop the others', async () => {
  const bad = { ...copy(later), period: { start: '2027-02-19', end: '2027-02-25' }, title: 'Broken' };
  const good = { ...copy(later), period: { start: '2027-02-26', end: '2027-03-04' }, title: 'Fine' };
  const [b, g] = [await rows(send(bad, { publish_at: '2099-01-01T09:00:00Z' })), await rows(send(good, { publish_at: '2099-01-01T09:00:00Z' }))];
  await w.db.query(`update reports set content = jsonb_set(content, '{items,0,nature}', '"rumour"') where id = $1`, [b.id]);
  await w.db.query(`update reports set publish_at = now() - interval '1 minute' where id in ($1, $2)`, [b.id, g.id]);
  assert.deepEqual(await rows(w.manager.rpc('publish_due_reports')), { published: 1, failed: 1 });
  for (let i = 0; i < 5; i++) await rows(w.manager.rpc('publish_due_reports'));
  const state = (await rows(w.manager.rpc('portal_overview'))).find((p: any) => p.slug === 'noravale');
  const broken = state.reports.find((r: any) => r.title === 'Broken');
  assert.deepEqual([broken.status, broken.attempts], ['failed', 5]);
  assert.match(broken.error, /nature/);
  assert.ok(state.runs.some((r: any) => !r.ok && r.error));
});

test('taking a report down hides it, its ideas and its PDF; it can come back', async () => {
  const report = noraDemo.reports[3];
  const series = `weekly:${report.period.start}`;
  const [{ pdf_path }] = await rows(nora.from('reports').select('pdf_path').eq('series', series));
  await rows(w.manager.rpc('portal_unpublish_report', { p_slug: 'noravale', p_series: series }));
  assert.deepEqual(await rows(nora.from('reports').select('id').eq('series', series)), []);
  assert.deepEqual(await rows(nora.from('report_items').select('id').eq('series', series)), []);
  assert.ok((await nora.storage.from('portal').createSignedUrl(pdf_path, 60)).error);
  await rows(send(report));
  assert.equal((await rows(nora.from('reports').select('id').eq('series', series))).length, 1);
  assert.equal((await nora.storage.from('portal').createSignedUrl(pdf_path, 60)).error, null);
});

test('inviting: the link works once, sets the password, and opens only that portal', async () => {
  const { data } = await w.manager.auth.admin.generateLink({ type: 'invite', email: 'second@demo.test', options: { data: { name: 'Second' } } });
  await rows(w.manager.rpc('portal_add_member', { p_slug: 'noravale', p_user: data.user!.id, p_name: 'Second', p_language: 'en' }));
  const token_hash = data.properties!.hashed_token;
  const first = await w.visitor.auth.verifyOtp({ token_hash, type: 'invite' });
  assert.equal(first.error, null);
  assert.ok((await w.visitor.auth.updateUser({ password: 'short' })).error);
  assert.equal((await w.visitor.auth.updateUser({ password: 'a-long-password' })).error, null);
  await w.visitor.auth.signOut();
  assert.ok((await w.visitor.auth.verifyOtp({ token_hash, type: 'invite' })).error);
  const second = await w.signIn('second@demo.test', 'a-long-password');
  assert.deepEqual((await rows(second.from('creators').select('slug'))).map((c: any) => c.slug), ['noravale']);
});

test('deleting a portal needs it offboarded and its name, and takes everything with it', async () => {
  const del = (p_confirm: string) => w.manager.rpc('portal_delete', { p_slug: 'solyteo', p_confirm });
  assert.match((await refusal(del('solyteo'))) || '', /Offboard/);
  await rows(w.manager.rpc('portal_set_status', { p_slug: 'solyteo', p_status: 'offboarded' }));
  assert.match((await refusal(del('yes'))) || '', /name/);
  const files = await rows(del('solyteo'));
  assert.ok(files.length >= 3);
  const theirs = w.made.solyteo.creatorId;
  for (const t of ['reports', 'brand_updates', 'comments', 'goals', 'memberships', 'idea_feedback']) assert.equal((await w.db.query(`select 1 from ${t} where creator_id = $1`, [theirs])).rows.length, 0, t);
  assert.ok((await rows(nora.from('brand_updates').select('id'))).length > 0);
});
