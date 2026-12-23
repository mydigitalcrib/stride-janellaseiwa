-- What a creator can do. Each function checks first that the portal is theirs and that the thing exists in it.

create function private.log(p_actor text, p_creator uuid, p_action text, p_entity text, p_entity_id text, p_detail jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor, user_id, creator_id, action, entity, entity_id, detail)
  values (p_actor, auth.uid(), p_creator, p_action, p_entity, p_entity_id, coalesce(p_detail, '{}'))
$$;

create function private.require_member(p_creator uuid) returns public.memberships
language plpgsql stable security definer set search_path = '' as $$
declare m public.memberships;
begin
  select * into m from public.memberships
  where creator_id = p_creator and user_id = auth.uid() and creator_id in (select private.my_creators());
  if not found then raise exception 'You can''t do that here.' using errcode = '42501'; end if;
  return m;
end $$;

/** What the app should show after signing in: 'active', 'paused' or 'none'. Says nothing about anybody else. */
create function public.my_access() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case when c.status = 'active' then 'active' when c.status = 'paused' then 'paused' else 'none' end
    from public.memberships m join public.creators c on c.id = m.creator_id
    where m.user_id = auth.uid() and m.revoked_at is null
    order by (c.status = 'active') desc limit 1), 'none')
$$;

create function public.set_my_preferences(p_creator uuid, p_language text default null, p_appearance text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_member(p_creator);
  update public.memberships set language = coalesce(p_language, language), appearance = coalesce(p_appearance, appearance)
  where creator_id = p_creator and user_id = auth.uid();
end $$;

create function public.see_notifications(p_creator uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_member(p_creator);
  update public.memberships set notifications_seen_at = now() where creator_id = p_creator and user_id = auth.uid();
end $$;

create function public.mark_report(p_creator uuid, p_series text, p_read boolean default null, p_bookmarked boolean default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  perform private.require_member(p_creator);
  select version into v from public.reports where creator_id = p_creator and series = p_series and status = 'published';
  if not found then raise exception 'That report isn''t here.' using errcode = 'P0002'; end if;
  insert into public.report_marks as m (user_id, creator_id, series, read_version, read_at, bookmarked)
  values (auth.uid(), p_creator, p_series, case when p_read then v end, case when p_read then now() end, coalesce(p_bookmarked, false))
  on conflict (user_id, creator_id, series) do update set
    read_version = case when p_read is null then m.read_version when p_read then v end,
    read_at = case when p_read is null then m.read_at when p_read then now() end,
    bookmarked = coalesce(p_bookmarked, m.bookmarked);
end $$;

/** state null takes the mark off. */
create function public.set_idea_state(p_creator uuid, p_series text, p_key text, p_state text, p_url text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare label text;
begin
  perform private.require_member(p_creator);
  select name into label from public.report_items where creator_id = p_creator and series = p_series and key = p_key;
  if not found then raise exception 'That idea isn''t here.' using errcode = 'P0002'; end if;
  if p_state is null then
    delete from public.idea_feedback where creator_id = p_creator and series = p_series and item_key = p_key;
  else
    insert into public.idea_feedback (creator_id, series, item_key, item_name, state, content_url, updated_by)
    values (p_creator, p_series, p_key, label, p_state, nullif(trim(p_url), ''), auth.uid())
    on conflict (creator_id, series, item_key) do update set
      state = excluded.state, item_name = excluded.item_name, updated_by = excluded.updated_by, updated_at = now(),
      content_url = case when excluded.state = 'published' then coalesce(excluded.content_url, public.idea_feedback.content_url) end;
  end if;
  perform private.log('creator', p_creator, 'idea ' || coalesce(p_state, 'cleared'), 'idea', p_series || '#' || p_key);
end $$;

create function public.add_comment(p_creator uuid, p_subject text, p_subject_id text, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me public.memberships; label text; made uuid;
begin
  me := private.require_member(p_creator);
  if length(trim(coalesce(p_body, ''))) = 0 then raise exception 'Write something first.' using errcode = '22023'; end if;
  label := case p_subject
    when 'idea' then (select name from public.report_items where creator_id = p_creator and series || '#' || key = p_subject_id)
    when 'opportunity' then (select brand_name from public.opportunities where creator_id = p_creator and published and id::text = p_subject_id)
    when 'goal' then (select title from public.goals where creator_id = p_creator and id::text = p_subject_id)
    when 'brand' then (select brand_name from public.brand_updates where creator_id = p_creator and id::text = p_subject_id)
    when 'meeting' then (select coalesce(title, 'Strategy meeting') from public.meetings where creator_id = p_creator and id::text = p_subject_id)
  end;
  if label is null then raise exception 'That isn''t here.' using errcode = 'P0002'; end if;
  if (select count(*) from public.comments where creator_id = p_creator and author = 'creator' and created_at > now() - interval '1 day') >= 200 then
    raise exception 'That''s a lot of comments for one day. Try again tomorrow.' using errcode = '54000';
  end if;
  insert into public.comments (creator_id, subject, subject_id, subject_label, body, author, author_name, user_id)
  values (p_creator, p_subject, p_subject_id, label, trim(p_body), 'creator', me.display_name, auth.uid()) returning id into made;
  perform private.log('creator', p_creator, 'comment', p_subject, p_subject_id);
  return made;
end $$;

/** An opinion for the manager. It never accepts anything, and nothing is sent. */
create function public.respond_to_opportunity(p_creator uuid, p_opportunity uuid, p_answer text, p_amount numeric default null,
  p_currency text default null, p_comment text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me public.memberships; made uuid;
begin
  me := private.require_member(p_creator);
  perform 1 from public.opportunities where id = p_opportunity and creator_id = p_creator and published and status = 'open';
  if not found then raise exception 'This opportunity is closed.' using errcode = 'P0002'; end if;
  if p_answer = 'different_rate' and (p_amount is null or p_currency is null) then
    raise exception 'Add the rate you have in mind.' using errcode = '22023';
  end if;
  if p_answer = 'more_info' and length(trim(coalesce(p_comment, ''))) = 0 then
    raise exception 'Say what you''d like to know.' using errcode = '22023';
  end if;
  insert into public.opportunity_responses (opportunity_id, creator_id, user_id, author_name, answer, suggested_amount, suggested_currency, comment)
  values (p_opportunity, p_creator, auth.uid(), me.display_name, p_answer,
    case when p_answer = 'different_rate' then p_amount end, case when p_answer = 'different_rate' then p_currency end, nullif(trim(p_comment), ''))
  returning id into made;
  perform private.log('creator', p_creator, 'answered ' || p_answer, 'opportunity', p_opportunity::text);
  return made;
end $$;

/** Creators move their own goals, never the manager's. */
create function public.update_my_goal(p_goal uuid, p_progress integer default null, p_done boolean default null) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.goals;
begin
  select * into g from public.goals where id = p_goal and creator_id in (select private.my_creators());
  if not found or g.owner <> 'creator' then raise exception 'That goal isn''t yours to change.' using errcode = '42501'; end if;
  update public.goals set
    progress = greatest(0, coalesce(p_progress, progress)),
    status = case when p_done is null then status when p_done then 'done' else 'open' end,
    updated_at = now()
  where id = p_goal;
  perform private.log('creator', g.creator_id, 'goal updated', 'goal', p_goal::text);
end $$;

create function public.save_reflection(p_creator uuid, p_month date, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_member(p_creator);
  perform 1 from public.goals where creator_id = p_creator and month = p_month;
  if not found then raise exception 'There are no goals for that month.' using errcode = 'P0002'; end if;
  insert into public.goal_months (creator_id, month, creator_reflection) values (p_creator, p_month, nullif(trim(p_text), ''))
  on conflict (creator_id, month) do update set creator_reflection = excluded.creator_reflection, updated_at = now();
  perform private.log('creator', p_creator, 'reflection', 'month', p_month::text);
end $$;

create function public.tick_action(p_action uuid, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.action_items;
begin
  select * into a from public.action_items where id = p_action and creator_id in (select private.my_creators());
  if not found or a.owner <> 'creator' then raise exception 'That one isn''t yours to tick.' using errcode = '42501'; end if;
  update public.action_items set done_at = case when p_done then now() end where id = p_action;
  perform private.log('creator', a.creator_id, case when p_done then 'action done' else 'action reopened' end, 'action', p_action::text);
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_creators() to authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function public.my_access(), public.set_my_preferences(uuid, text, text), public.see_notifications(uuid),
  public.mark_report(uuid, text, boolean, boolean), public.set_idea_state(uuid, text, text, text, text),
  public.add_comment(uuid, text, text, text), public.respond_to_opportunity(uuid, uuid, text, numeric, text, text),
  public.update_my_goal(uuid, integer, boolean), public.save_reflection(uuid, date, text), public.tick_action(uuid, boolean) to authenticated;
