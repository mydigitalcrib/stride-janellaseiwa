-- Who can read what. Two locks on every table: no permission at all unless it's given here, and Row Level Security on top.

-- 1. Take everything away first. Older Supabase projects give new tables to every visitor by default; newer ones don't.
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on schema private from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public;

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema private to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- 2. The portals the signed-in person can open right now. Pausing a portal or revoking a person empties this list, so access ends
--    with the next request even if their session hasn't expired.
create function private.my_creators() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.creator_id
  from public.memberships m
  join public.creators c on c.id = m.creator_id
  where m.user_id = (select auth.uid()) and m.revoked_at is null and c.status = 'active'
$$;
revoke all on function private.my_creators() from public;
grant execute on function private.my_creators() to authenticated;

-- 3. Row Level Security on every table, also for the table's owner.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- 4. Read-only, and only their own. audit_log and sync_runs have no policy, so nobody but the manager's side sees them.
grant select on public.creators, public.memberships, public.brand_updates, public.brand_events, public.opportunities,
  public.opportunity_responses, public.report_items, public.idea_feedback, public.report_marks, public.goals, public.goal_months,
  public.meetings, public.action_items, public.documents, public.comments, public.notifications to authenticated;
-- Without the columns about failed attempts and the publishing queue.
grant select (id, creator_id, type, period_start, period_end, series, version, language, title, subtitle, summary, research_from,
  research_to, content, change_note, pdf_path, status, published_at) on public.reports to authenticated;

create policy "own portal" on public.creators for select to authenticated using (id in (select private.my_creators()));
create policy "own membership" on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) and creator_id in (select private.my_creators()));
create policy "own brands" on public.brand_updates for select to authenticated using (creator_id in (select private.my_creators()));
create policy "own brand history" on public.brand_events for select to authenticated using (creator_id in (select private.my_creators()));
create policy "own opportunities" on public.opportunities for select to authenticated
  using (published and creator_id in (select private.my_creators()));
create policy "own answers" on public.opportunity_responses for select to authenticated using (creator_id in (select private.my_creators()));
create policy "own published reports" on public.reports for select to authenticated
  using (status in ('published', 'superseded') and creator_id in (select private.my_creators()));
create policy "own report items" on public.report_items for select to authenticated using (creator_id in (select private.my_creators()));
create policy "own idea feedback" on public.idea_feedback for select to authenticated using (creator_id in (select private.my_creators()));
create policy "own marks" on public.report_marks for select to authenticated
  using (user_id = (select auth.uid()) and creator_id in (select private.my_creators()));
create policy "own goals" on public.goals for select to authenticated using (creator_id in (select private.my_creators()));
create policy "own months" on public.goal_months for select to authenticated using (creator_id in (select private.my_creators()));
create policy "own meetings" on public.meetings for select to authenticated using (creator_id in (select private.my_creators()));
create policy "own action items" on public.action_items for select to authenticated using (creator_id in (select private.my_creators()));
create policy "own documents" on public.documents for select to authenticated using (creator_id in (select private.my_creators()));
create policy "own comments" on public.comments for select to authenticated using (creator_id in (select private.my_creators()));
create policy "own notifications" on public.notifications for select to authenticated using (creator_id in (select private.my_creators()));
