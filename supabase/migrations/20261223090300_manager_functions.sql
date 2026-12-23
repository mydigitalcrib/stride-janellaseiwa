-- What Stride OS can do, through the synchronisation on Michelle's computer. Only the secret key can call these; it never leaves that computer.

/** Refuses a detail that isn't on the list, so a private field sent by mistake stops the whole publication instead of arriving here. */
create function private.only_keys(p jsonb, p_allowed text[], p_where text) returns void
language plpgsql immutable set search_path = '' as $$
declare extra text;
begin
  if p is null or jsonb_typeof(p) = 'null' then return; end if;
  if jsonb_typeof(p) = 'array' then
    for extra in select k from jsonb_array_elements(p) e, jsonb_object_keys(e) k where k <> all (p_allowed) limit 1 loop
      raise exception '"%" can''t be published in %. Nothing was changed.', extra, p_where using errcode = '22023';
    end loop;
  else
    for extra in select k from jsonb_object_keys(p) k where k <> all (p_allowed) limit 1 loop
      raise exception '"%" can''t be published in %. Nothing was changed.', extra, p_where using errcode = '22023';
    end loop;
  end if;
end $$;

create function private.creator_by_slug(p_slug text) returns public.creators
language plpgsql security definer set search_path = '' as $$
declare c public.creators;
begin
  select * into c from public.creators where slug = p_slug for update;
  if not found then raise exception 'There is no portal called "%".', p_slug using errcode = 'P0002'; end if;
  return c;
end $$;

/**
 * Makes a portal exactly what the approved snapshot says, all or nothing. What isn't in it any more stops being visible.
 * What the creator wrote or ticked is never overwritten.
 */
create function public.portal_publish(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c public.creators;
  who jsonb := p -> 'creator';
  counts jsonb;
  t text;
  foreign_id boolean;
begin
  if p ->> 'contract' is distinct from 'byb.snapshot/1' then raise exception 'This snapshot has another format. Update both sides first.' using errcode = '22023'; end if;
  perform private.only_keys(p, '{contract,creator,brands,opportunities,goals,months,meetings,actions,documents}', 'a snapshot');
  perform private.only_keys(who, '{slug,display_name,greeting_name,handle,profile,theme,language,timezone,manager_note,manager_note_on}', 'the profile');
  perform private.only_keys(p -> 'brands', '{id,brand_name,name_hidden,logo,category,source,status,first_contact_on,latest_activity_on,next_step,deliverables,budget_amount,budget_currency,timeline,public_note,events}', 'a brand');
  perform private.only_keys(p -> 'opportunities', '{id,brand_name,title,overview,compensation_amount,compensation_currency,compensation_note,deliverables,usage_rights,exclusivity,campaign_dates,decide_by,brief,brief_path,recommendation,status,outcome}', 'an opportunity');
  perform private.only_keys(p -> 'goals', '{id,month,owner,title,detail,metric,target,progress,due_on,status,position}', 'a goal');
  perform private.only_keys(p -> 'months', '{month,manager_reflection}', 'a month');
  perform private.only_keys(p -> 'meetings', '{id,title,starts_at,minutes,status,agenda,notes,join_url}', 'a meeting');
  perform private.only_keys(p -> 'actions', '{id,meeting_id,owner,title,due_on,done_at,position}', 'an action');
  perform private.only_keys(p -> 'documents', '{id,title,kind,note,url,storage_path,position}', 'a document');

  insert into public.creators as x (slug, display_name, greeting_name, handle, profile, theme, language, timezone, manager_note, manager_note_on)
  values (who ->> 'slug', who ->> 'display_name', who ->> 'greeting_name', who ->> 'handle', coalesce(who -> 'profile', '{}'), coalesce(who -> 'theme', '{}'),
    coalesce(who ->> 'language', 'en'), coalesce(who ->> 'timezone', 'UTC'), who ->> 'manager_note', (who ->> 'manager_note_on')::date)
  on conflict (slug) do update set
    display_name = excluded.display_name, greeting_name = excluded.greeting_name, handle = excluded.handle, profile = excluded.profile,
    theme = excluded.theme, language = excluded.language, timezone = excluded.timezone, manager_note = excluded.manager_note,
    manager_note_on = excluded.manager_note_on, updated_at = now()
  returning * into c;
  if c.status = 'offboarded' then raise exception 'This creator was offboarded, so nothing can be published.' using errcode = '55000'; end if;
  if exists (select 1 from unnest(array[c.profile ->> 'photo', c.profile ->> 'cover']) x where x like 'storage:%' and split_part(substr(x, 9), '/', 1) <> c.id::text) then
    raise exception 'The photo belongs to another portal. Nothing was changed.' using errcode = '22023';
  end if;

  -- An id that belongs to somebody else's portal stops everything, before anything is touched.
  foreach t in array '{brands:brand_updates,opportunities:opportunities,goals:goals,meetings:meetings,actions:action_items,documents:documents}'::text[] loop
    execute format('select exists (select 1 from public.%I where creator_id <> $1 and id in (select (e ->> ''id'')::uuid from jsonb_array_elements($2) e))', split_part(t, ':', 2))
      into foreign_id using c.id, coalesce(p -> split_part(t, ':', 1), '[]');
    if foreign_id then raise exception 'Some records belong to another portal. Nothing was changed.' using errcode = '22023'; end if;
  end loop;

  -- Brands. Their history is written again each time, from the dates in Stride OS.
  delete from public.brand_updates b where b.creator_id = c.id and b.id not in (select (e ->> 'id')::uuid from jsonb_array_elements(coalesce(p -> 'brands', '[]')) e);
  insert into public.brand_updates as b (id, creator_id, brand_name, name_hidden, logo, category, source, status, first_contact_on, latest_activity_on,
    next_step, deliverables, budget_amount, budget_currency, timeline, public_note)
  select r.id, c.id, r.brand_name, coalesce(r.name_hidden, false), r.logo, r.category, coalesce(r.source, 'manager'), r.status, r.first_contact_on,
    r.latest_activity_on, r.next_step, r.deliverables, r.budget_amount, r.budget_currency, r.timeline, r.public_note
  from jsonb_to_recordset(coalesce(p -> 'brands', '[]')) as r(id uuid, brand_name text, name_hidden boolean, logo text, category text, source text, status text,
    first_contact_on date, latest_activity_on date, next_step text, deliverables text, budget_amount numeric, budget_currency text, timeline text, public_note text)
  on conflict (id) do update set
    brand_name = excluded.brand_name, name_hidden = excluded.name_hidden, logo = excluded.logo, category = excluded.category, source = excluded.source,
    status = excluded.status, first_contact_on = excluded.first_contact_on, latest_activity_on = excluded.latest_activity_on, next_step = excluded.next_step,
    deliverables = excluded.deliverables, budget_amount = excluded.budget_amount, budget_currency = excluded.budget_currency, timeline = excluded.timeline,
    public_note = excluded.public_note, updated_at = now()
  where b.creator_id = excluded.creator_id;
  delete from public.brand_events where creator_id = c.id;
  perform private.only_keys(e -> 'events', '{happened_on,kind,note}', 'a brand''s history') from jsonb_array_elements(coalesce(p -> 'brands', '[]')) e;
  insert into public.brand_events (brand_id, creator_id, happened_on, kind, note)
  select (b ->> 'id')::uuid, c.id, (e ->> 'happened_on')::date, e ->> 'kind', e ->> 'note'
  from jsonb_array_elements(coalesce(p -> 'brands', '[]')) b, jsonb_array_elements(coalesce(b -> 'events', '[]')) e;

  -- Opportunities. One that's taken away is hidden, not deleted, so the creator's answers aren't lost.
  update public.opportunities o set published = false, updated_at = now()
  where o.creator_id = c.id and o.published and o.id not in (select (e ->> 'id')::uuid from jsonb_array_elements(coalesce(p -> 'opportunities', '[]')) e);
  insert into public.notifications (creator_id, kind, title, link)
  select c.id, 'opportunity', r.brand_name, '/opportunities/' || r.id
  from jsonb_to_recordset(coalesce(p -> 'opportunities', '[]')) as r(id uuid, brand_name text, status text)
  where coalesce(r.status, 'open') = 'open' and not exists (select 1 from public.opportunities o where o.id = r.id and o.published);
  insert into public.opportunities as o (id, creator_id, brand_name, title, overview, compensation_amount, compensation_currency, compensation_note, deliverables,
    usage_rights, exclusivity, campaign_dates, decide_by, brief, brief_path, recommendation, status, outcome)
  select r.id, c.id, r.brand_name, r.title, r.overview, r.compensation_amount, r.compensation_currency, r.compensation_note, r.deliverables, r.usage_rights,
    r.exclusivity, r.campaign_dates, r.decide_by, r.brief, r.brief_path, r.recommendation, coalesce(r.status, 'open'), r.outcome
  from jsonb_to_recordset(coalesce(p -> 'opportunities', '[]')) as r(id uuid, brand_name text, title text, overview text, compensation_amount numeric,
    compensation_currency text, compensation_note text, deliverables text, usage_rights text, exclusivity text, campaign_dates text, decide_by date, brief text,
    brief_path text, recommendation text, status text, outcome text)
  on conflict (id) do update set
    brand_name = excluded.brand_name, title = excluded.title, overview = excluded.overview, compensation_amount = excluded.compensation_amount,
    compensation_currency = excluded.compensation_currency, compensation_note = excluded.compensation_note, deliverables = excluded.deliverables,
    usage_rights = excluded.usage_rights, exclusivity = excluded.exclusivity, campaign_dates = excluded.campaign_dates, decide_by = excluded.decide_by,
    brief = excluded.brief, brief_path = excluded.brief_path, recommendation = excluded.recommendation, status = excluded.status, outcome = excluded.outcome,
    published = true, updated_at = now()
  where o.creator_id = excluded.creator_id;

  -- Goals. The creator's own progress is theirs: publishing changes the wording, never how far they've got.
  delete from public.goals g where g.creator_id = c.id and g.id not in (select (e ->> 'id')::uuid from jsonb_array_elements(coalesce(p -> 'goals', '[]')) e);
  insert into public.goals as g (id, creator_id, month, owner, title, detail, metric, target, progress, due_on, status, position)
  select r.id, c.id, r.month, r.owner, r.title, r.detail, r.metric, r.target, coalesce(r.progress, 0), r.due_on, coalesce(r.status, 'open'), coalesce(r.position, 0)
  from jsonb_to_recordset(coalesce(p -> 'goals', '[]')) as r(id uuid, month date, owner text, title text, detail text, metric text, target integer,
    progress integer, due_on date, status text, position integer)
  on conflict (id) do update set
    month = excluded.month, owner = excluded.owner, title = excluded.title, detail = excluded.detail, metric = excluded.metric, target = excluded.target,
    due_on = excluded.due_on, position = excluded.position, updated_at = now(),
    progress = case when excluded.owner = 'creator' then g.progress else excluded.progress end,
    status = case when excluded.owner = 'creator' and excluded.status <> 'moved' then g.status else excluded.status end
  where g.creator_id = excluded.creator_id;
  insert into public.goal_months (creator_id, month, manager_reflection)
  select c.id, r.month, r.manager_reflection from jsonb_to_recordset(coalesce(p -> 'months', '[]')) as r(month date, manager_reflection text)
  on conflict (creator_id, month) do update set manager_reflection = excluded.manager_reflection, updated_at = now();

  -- Meetings and what was agreed in them.
  insert into public.notifications (creator_id, kind, title, link)
  select c.id, 'meeting', coalesce(r.title, 'Strategy meeting'), '/meetings'
  from jsonb_to_recordset(coalesce(p -> 'meetings', '[]')) as r(id uuid, title text, starts_at timestamptz, status text)
  where r.status = 'confirmed' and r.starts_at > now() and not exists (select 1 from public.meetings m where m.id = r.id and m.status = 'confirmed' and m.starts_at = r.starts_at);
  delete from public.meetings m where m.creator_id = c.id and m.id not in (select (e ->> 'id')::uuid from jsonb_array_elements(coalesce(p -> 'meetings', '[]')) e);
  insert into public.meetings as m (id, creator_id, title, starts_at, minutes, status, agenda, notes, join_url)
  select r.id, c.id, r.title, r.starts_at, coalesce(r.minutes, 30), coalesce(r.status, 'proposed'), coalesce(r.agenda, '[]'), r.notes, r.join_url
  from jsonb_to_recordset(coalesce(p -> 'meetings', '[]')) as r(id uuid, title text, starts_at timestamptz, minutes integer, status text, agenda jsonb, notes text, join_url text)
  on conflict (id) do update set title = excluded.title, starts_at = excluded.starts_at, minutes = excluded.minutes, status = excluded.status,
    agenda = excluded.agenda, notes = excluded.notes, join_url = excluded.join_url, updated_at = now()
  where m.creator_id = excluded.creator_id;
  delete from public.action_items a where a.creator_id = c.id and a.id not in (select (e ->> 'id')::uuid from jsonb_array_elements(coalesce(p -> 'actions', '[]')) e);
  insert into public.action_items as a (id, creator_id, meeting_id, owner, title, due_on, done_at, position)
  select r.id, c.id, r.meeting_id, r.owner, r.title, r.due_on, r.done_at, coalesce(r.position, 0)
  from jsonb_to_recordset(coalesce(p -> 'actions', '[]')) as r(id uuid, meeting_id uuid, owner text, title text, due_on date, done_at timestamptz, position integer)
  on conflict (id) do update set meeting_id = excluded.meeting_id, owner = excluded.owner, title = excluded.title, due_on = excluded.due_on, position = excluded.position,
    done_at = case when excluded.owner = 'creator' then coalesce(a.done_at, excluded.done_at) else excluded.done_at end
  where a.creator_id = excluded.creator_id;

  delete from public.documents d where d.creator_id = c.id and d.id not in (select (e ->> 'id')::uuid from jsonb_array_elements(coalesce(p -> 'documents', '[]')) e);
  if exists (select 1 from jsonb_array_elements(coalesce(p -> 'documents', '[]') || coalesce(p -> 'opportunities', '[]')) e
             where coalesce(e ->> 'storage_path', e ->> 'brief_path') is not null and split_part(coalesce(e ->> 'storage_path', e ->> 'brief_path'), '/', 1) <> c.id::text) then
    raise exception 'A file belongs to another portal. Nothing was changed.' using errcode = '22023';
  end if;
  insert into public.documents as d (id, creator_id, title, kind, note, url, storage_path, position)
  select r.id, c.id, r.title, r.kind, r.note, r.url, r.storage_path, coalesce(r.position, 0)
  from jsonb_to_recordset(coalesce(p -> 'documents', '[]')) as r(id uuid, title text, kind text, note text, url text, storage_path text, position integer)
  on conflict (id) do update set title = excluded.title, kind = excluded.kind, note = excluded.note, url = excluded.url, storage_path = excluded.storage_path,
    position = excluded.position, updated_at = now()
  where d.creator_id = excluded.creator_id;

  -- What's there now has to be exactly what was sent (the same id twice, for example, would leave one missing).
  counts := jsonb_build_object(
    'brands', (select count(*) from public.brand_updates where creator_id = c.id),
    'opportunities', (select count(*) from public.opportunities where creator_id = c.id and published),
    'goals', (select count(*) from public.goals where creator_id = c.id),
    'meetings', (select count(*) from public.meetings where creator_id = c.id),
    'actions', (select count(*) from public.action_items where creator_id = c.id),
    'documents', (select count(*) from public.documents where creator_id = c.id));
  if exists (select 1 from jsonb_each_text(counts) x where x.value::int <> jsonb_array_length(coalesce(p -> x.key, '[]'))) then
    raise exception 'What arrived isn''t the same as what was sent. Nothing was changed.' using errcode = '22023';
  end if;

  update public.creators set last_synced_at = now() where id = c.id;
  insert into public.sync_runs (creator_id, kind, ok, counts) values (c.id, 'publish', true, counts);
  perform private.log('manager', c.id, 'published', 'portal', c.slug, counts);
  return jsonb_build_object('creator_id', c.id, 'counts', counts, 'synced_at', now());
end $$;

-- ---- reports ----

/** Makes a report the visible one of its period: the version before stays as history, and the creator gets a notice. */
create function private.release_report(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.reports; item jsonb; n integer := 0;
begin
  select * into r from public.reports where id = p_id for update;
  if r.status = 'published' then return; end if;
  perform 1 from public.creators where id = r.creator_id and status = 'active';
  if not found then raise exception 'The portal is paused.'; end if;
  if exists (select 1 from public.reports where creator_id = r.creator_id and series = r.series and status = 'published' and version > r.version) then
    raise exception 'A newer version is already published.';
  end if;
  delete from public.report_items i using public.reports o where i.report_id = o.id and o.creator_id = r.creator_id and o.series = r.series;
  update public.reports set status = 'superseded' where creator_id = r.creator_id and series = r.series and status = 'published';
  for item in select * from jsonb_array_elements(coalesce(r.content -> 'items', '[]')) loop
    n := n + 1;
    insert into public.report_items (report_id, creator_id, series, key, position, kind, nature, name, description, platforms, category, pillar, maturity, confidence, window_from, window_to, detail)
    values (r.id, r.creator_id, r.series, item ->> 'key', n, item ->> 'kind', item ->> 'nature', item ->> 'name', item ->> 'description',
      coalesce(array(select jsonb_array_elements_text(item -> 'platforms')), '{}'), item ->> 'category', item ->> 'pillar', item ->> 'maturity', item ->> 'confidence',
      (item #>> '{window,from}')::date, (item #>> '{window,to}')::date, item);
  end loop;
  update public.reports set status = 'published', published_at = now(), last_error = null where id = r.id;
  insert into public.notifications (creator_id, kind, title, link) values (r.creator_id, 'report', r.title, '/trends/' || r.type || '/' || r.period_start);
end $$;

/**
 * Takes an approved report. Now, or at publish_at, when the schedule in the cloud publishes it with Michelle's computer off.
 * Sending the same one twice changes nothing.
 */
create function public.portal_publish_report(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c public.creators;
  r jsonb := p -> 'report';
  old public.reports;
  made public.reports;
  at_time timestamptz := coalesce((p ->> 'publish_at')::timestamptz, now());
  v integer := coalesce((r ->> 'version')::integer, 1);
begin
  perform private.only_keys(p, '{creator,report,checksum,pdf_path,publish_at}', 'a report');
  if r ->> 'schema' is distinct from 'byb.trend-report/1' then raise exception 'This report has another format.' using errcode = '22023'; end if;
  c := private.creator_by_slug(p ->> 'creator');
  if r ->> 'creator' is distinct from c.slug then raise exception 'This report is for "%", not for "%".', r ->> 'creator', c.slug using errcode = '22023'; end if;
  if c.status = 'offboarded' then raise exception 'This creator was offboarded, so nothing can be published.' using errcode = '55000'; end if;
  if length(coalesce(p ->> 'checksum', '')) < 32 then raise exception 'The report has no checksum.' using errcode = '22023'; end if;
  if p ->> 'pdf_path' is not null and split_part(p ->> 'pdf_path', '/', 1) <> c.id::text then
    raise exception 'The PDF belongs to another portal. Nothing was changed.' using errcode = '22023';
  end if;

  select * into old from public.reports where creator_id = c.id and type = r ->> 'type' and period_start = (r #>> '{period,start}')::date
    and period_end = (r #>> '{period,end}')::date and version = v for update;
  if found then
    if old.checksum <> p ->> 'checksum' then
      raise exception 'Version % of this report is already here with other content. Give the new one the next version number.', v using errcode = '23505';
    end if;
    -- The same file again: a retry, or bringing back one that was taken down.
    if old.status in ('unpublished', 'failed', 'scheduled') then
      update public.reports set status = 'scheduled', publish_at = at_time, attempts = 0, last_error = null, pdf_path = coalesce(p ->> 'pdf_path', pdf_path) where id = old.id;
      if at_time <= now() then perform private.release_report(old.id); end if;
    end if;
    select * into made from public.reports where id = old.id;
    return jsonb_build_object('id', made.id, 'series', made.series, 'status', made.status, 'already', old.status in ('published', 'superseded'));
  end if;

  if exists (select 1 from public.reports where creator_id = c.id and type = r ->> 'type' and period_start = (r #>> '{period,start}')::date and version > v) then
    raise exception 'There is already a newer version of this report.' using errcode = '23505';
  end if;
  insert into public.reports (creator_id, type, period_start, period_end, series, version, language, title, subtitle, summary, research_from, research_to, content,
    checksum, change_note, pdf_path, created_by, publish_at)
  values (c.id, r ->> 'type', (r #>> '{period,start}')::date, (r #>> '{period,end}')::date, (r ->> 'type') || ':' || (r #>> '{period,start}'), v,
    coalesce(r ->> 'language', 'en'), r ->> 'title', r ->> 'subtitle', r ->> 'summary', (r #>> '{research,from}')::date, (r #>> '{research,to}')::date, r,
    p ->> 'checksum', r ->> 'changeNote', p ->> 'pdf_path', r ->> 'createdBy', at_time)
  returning * into made;
  if at_time <= now() then perform private.release_report(made.id); end if;
  select * into made from public.reports where id = made.id;
  perform private.log('manager', c.id, 'report ' || made.status, 'report', made.series, jsonb_build_object('version', v));
  insert into public.sync_runs (creator_id, kind, ok, counts) values (c.id, 'report', true, jsonb_build_object('series', made.series, 'version', v, 'status', made.status));
  return jsonb_build_object('id', made.id, 'series', made.series, 'status', made.status, 'already', false);
end $$;

/** Run by the cloud's own schedule. One report failing doesn't stop the others; it's tried again up to five times. */
create function public.publish_due_reports() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r record; done integer := 0; failed integer := 0;
begin
  for r in select x.id, x.creator_id, x.series, x.version, x.attempts from public.reports x join public.creators c on c.id = x.creator_id
           where x.status = 'scheduled' and x.publish_at <= now() and c.status = 'active' order by x.publish_at for update of x skip locked loop
    begin
      perform private.release_report(r.id);
      done := done + 1;
      insert into public.sync_runs (creator_id, kind, ok, counts) values (r.creator_id, 'scheduled report', true, jsonb_build_object('series', r.series, 'version', r.version));
      perform private.log('schedule', r.creator_id, 'report published', 'report', r.series, jsonb_build_object('version', r.version));
    exception when others then
      failed := failed + 1;
      update public.reports set attempts = attempts + 1, last_error = sqlerrm, status = case when attempts + 1 >= 5 then 'failed' else 'scheduled' end where id = r.id;
      insert into public.sync_runs (creator_id, kind, ok, counts, error) values (r.creator_id, 'scheduled report', false, jsonb_build_object('series', r.series, 'try', r.attempts + 1), sqlerrm);
    end;
  end loop;
  return jsonb_build_object('published', done, 'failed', failed);
end $$;

/** Takes a report off the portal. Its file and the creator's marks stay, so it can come back. */
create function public.portal_unpublish_report(p_slug text, p_series text) returns integer
language plpgsql security definer set search_path = '' as $$
declare c public.creators; n integer;
begin
  c := private.creator_by_slug(p_slug);
  delete from public.report_items where creator_id = c.id and series = p_series;
  update public.reports set status = 'unpublished' where creator_id = c.id and series = p_series and status in ('published', 'superseded', 'scheduled');
  get diagnostics n = row_count;
  delete from public.notifications where creator_id = c.id and kind = 'report' and link = '/trends/' || replace(p_series, ':', '/');
  perform private.log('manager', c.id, 'report unpublished', 'report', p_series);
  return n;
end $$;

-- ---- people and access ----

create function public.portal_set_status(p_slug text, p_status text) returns text
language plpgsql security definer set search_path = '' as $$
declare c public.creators;
begin
  if p_status not in ('active', 'paused', 'offboarded') then raise exception 'Unknown status.' using errcode = '22023'; end if;
  c := private.creator_by_slug(p_slug);
  update public.creators set status = p_status, offboarded_at = case when p_status = 'offboarded' then now() end, updated_at = now() where id = c.id;
  if p_status = 'offboarded' then update public.memberships set revoked_at = coalesce(revoked_at, now()) where creator_id = c.id; end if;
  perform private.log('manager', c.id, 'access ' || p_status, 'portal', c.slug);
  return p_status;
end $$;

create function public.portal_add_member(p_slug text, p_user uuid, p_name text, p_language text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.creators;
begin
  c := private.creator_by_slug(p_slug);
  if c.status = 'offboarded' then raise exception 'This creator was offboarded.' using errcode = '55000'; end if;
  insert into public.memberships (creator_id, user_id, display_name, language) values (c.id, p_user, p_name, p_language)
  on conflict (creator_id, user_id) do update set display_name = excluded.display_name, revoked_at = null;
  perform private.log('manager', c.id, 'person added', 'member', p_user::text);
end $$;

create function public.portal_revoke_member(p_slug text, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.creators;
begin
  c := private.creator_by_slug(p_slug);
  update public.memberships set revoked_at = now() where creator_id = c.id and user_id = p_user and revoked_at is null;
  perform private.log('manager', c.id, 'person removed', 'member', p_user::text);
end $$;

-- ---- back to Stride OS ----

/** Everything the creator did since a moment, for Michelle's own records. */
create function public.portal_feedback(p_slug text, p_since timestamptz default '-infinity') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.creators;
begin
  c := private.creator_by_slug(p_slug);
  return jsonb_build_object(
    'at', now(),
    'responses', (select coalesce(jsonb_agg(to_jsonb(x) - 'user_id' - 'creator_id' order by x.created_at), '[]') from public.opportunity_responses x where x.creator_id = c.id and x.created_at > p_since),
    'ideas', (select coalesce(jsonb_agg(to_jsonb(x) - 'updated_by' - 'creator_id' order by x.updated_at), '[]') from public.idea_feedback x where x.creator_id = c.id and x.updated_at > p_since),
    'comments', (select coalesce(jsonb_agg(to_jsonb(x) - 'user_id' - 'creator_id' order by x.created_at), '[]') from public.comments x where x.creator_id = c.id and x.author = 'creator' and x.created_at > p_since),
    'goals', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'progress', x.progress, 'status', x.status, 'updated_at', x.updated_at) order by x.updated_at), '[]')
      from public.goals x where x.creator_id = c.id and x.owner = 'creator' and x.updated_at > p_since),
    'reflections', (select coalesce(jsonb_agg(jsonb_build_object('month', x.month, 'text', x.creator_reflection, 'updated_at', x.updated_at) order by x.month), '[]')
      from public.goal_months x where x.creator_id = c.id and x.creator_reflection is not null and x.updated_at > p_since),
    'actions', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'done_at', x.done_at) order by x.done_at), '[]')
      from public.action_items x where x.creator_id = c.id and x.owner = 'creator' and x.done_at > p_since),
    'reads', (select coalesce(jsonb_agg(jsonb_build_object('series', x.series, 'version', x.read_version, 'at', x.read_at) order by x.read_at), '[]')
      from public.report_marks x where x.creator_id = c.id and x.read_at > p_since));
end $$;

create function public.portal_reply(p_slug text, p_subject text, p_subject_id text, p_label text, p_body text, p_name text, p_link text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c public.creators; made uuid;
begin
  c := private.creator_by_slug(p_slug);
  insert into public.comments (creator_id, subject, subject_id, subject_label, body, author, author_name)
  values (c.id, p_subject, p_subject_id, p_label, trim(p_body), 'manager', p_name) returning id into made;
  insert into public.notifications (creator_id, kind, title, link) values (c.id, 'reply', p_label, p_link);
  perform private.log('manager', c.id, 'reply', p_subject, p_subject_id);
  return made;
end $$;

/** The state of every portal, for the Creator Portals page. */
create function public.portal_overview() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'slug', c.slug, 'name', c.display_name, 'status', c.status, 'last_synced_at', c.last_synced_at, 'offboarded_at', c.offboarded_at,
    'delete_due', c.status = 'offboarded' and c.offboarded_at < now() - interval '90 days',
    'members', (select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', m.display_name, 'revoked_at', m.revoked_at)), '[]') from public.memberships m where m.creator_id = c.id),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('series', r.series, 'version', r.version, 'title', r.title, 'status', r.status, 'publish_at', r.publish_at,
      'published_at', r.published_at, 'attempts', r.attempts, 'error', r.last_error) order by r.period_end desc, r.version desc), '[]') from public.reports r where r.creator_id = c.id),
    'runs', (select coalesce(jsonb_agg(jsonb_build_object('at', s.at, 'kind', s.kind, 'ok', s.ok, 'counts', s.counts, 'error', s.error) order by s.at desc), '[]')
      from (select * from public.sync_runs s where s.creator_id = c.id order by s.at desc limit 20) s)
  ) order by c.display_name), '[]') from public.creators c
$$;

/** A failed attempt, written down on its own because the failed one was undone whole. */
create function public.portal_log_failure(p_slug text, p_kind text, p_error text) returns void
language sql security definer set search_path = '' as $$
  insert into public.sync_runs (creator_id, kind, ok, error) values ((select id from public.creators where slug = p_slug), p_kind, false, left(p_error, 500))
$$;

-- ---- keeping and deleting ----

/** Deletes a portal and everything in it, for good. Only one already offboarded, and only with its name typed. Returns its files, to delete them too. */
create function public.portal_delete(p_slug text, p_confirm text) returns text[]
language plpgsql security definer set search_path = '' as $$
declare c public.creators; files text[];
begin
  c := private.creator_by_slug(p_slug);
  if c.status <> 'offboarded' then raise exception 'Offboard the creator first.' using errcode = '55000'; end if;
  if p_confirm is distinct from c.slug then raise exception 'Type the portal''s name to delete it.' using errcode = '22023'; end if;
  select array_agg(path) into files from (
    select pdf_path as path from public.reports where creator_id = c.id and pdf_path is not null
    union select storage_path from public.documents where creator_id = c.id and storage_path is not null
    union select brief_path from public.opportunities where creator_id = c.id and brief_path is not null) f;
  delete from public.creators where id = c.id;
  perform private.log('manager', c.id, 'portal deleted', 'portal', null);
  return coalesce(files, '{}');
end $$;

/** Old logs go by themselves: activity after 12 months, notices after 6. */
create function public.portal_cleanup() returns void
language sql security definer set search_path = '' as $$
  delete from public.audit_log where at < now() - interval '12 months';
  delete from public.sync_runs where at < now() - interval '12 months';
  delete from public.notifications where created_at < now() - interval '6 months';
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_creators() to authenticated;
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'portal\_%' or p.proname = 'publish_due_reports') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
