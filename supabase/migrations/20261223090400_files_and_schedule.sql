-- Private files (report PDFs, briefs, documents) and the cloud's own schedule.
-- Every file lives in a folder named after its creator: <creator id>/reports/…, and is only opened with a link that expires.

insert into storage.buckets (id, name, public) values ('portal', 'portal', false) on conflict (id) do update set public = false;

/** A file can be opened only while something visible in the person's own portal points to it. */
create function private.can_open_file(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.reports r where r.pdf_path = p_name and r.status in ('published', 'superseded') and r.creator_id in (select private.my_creators())
    union all select 1 from public.documents d where d.storage_path = p_name and d.creator_id in (select private.my_creators())
    union all select 1 from public.opportunities o where o.brief_path = p_name and o.published and o.creator_id in (select private.my_creators())
    union all select 1 from public.creators c where 'storage:' || p_name in (c.profile ->> 'photo', c.profile ->> 'cover') and c.id in (select private.my_creators()))
$$;
revoke all on function private.can_open_file(text) from public, anon;
grant execute on function private.can_open_file(text) to authenticated;

-- Reading only. There is no policy to upload, change or delete, so creators can't.
create policy "own portal files" on storage.objects for select to authenticated using (bucket_id = 'portal' and private.can_open_file(name));

-- Every ten minutes the database publishes the approved reports whose time has come, with every computer off. Once a week it clears old logs.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('publish-due-reports', '*/10 * * * *', 'select public.publish_due_reports()');
    perform cron.schedule('portal-cleanup', '15 4 * * 0', 'select public.portal_cleanup()');
  else
    raise notice 'pg_cron isn''t available here, so scheduled reports won''t publish by themselves.';
  end if;
end $$;
