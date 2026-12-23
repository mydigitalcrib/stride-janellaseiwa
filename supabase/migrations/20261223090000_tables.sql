-- Behind Your Brand: tables.
--
-- What reaches this database has already been approved, item by item, in Stride OS. Notes, contacts, minimum rates, commissions and
-- negotiation history have no column here on purpose: what isn't here can't leak from here.
-- Creators read rows and call functions. They never write to a table directly (see the next two files).

create schema if not exists private;

create table public.creators (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  display_name text not null check (length(display_name) between 1 and 120),
  greeting_name text not null check (length(greeting_name) between 1 and 60),
  handle text,
  profile jsonb not null default '{}',      -- { line, pillars[], platforms[], website, photo }
  theme jsonb not null default '{}',        -- { base: 'editorial' | 'playful' | 'house', colours… }: a new look needs no new code
  language text not null default 'en' check (language in ('en', 'es')),
  timezone text not null default 'UTC',
  status text not null default 'active' check (status in ('active', 'paused', 'offboarded')),
  manager_note text,
  manager_note_on date,
  last_synced_at timestamptz,
  offboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Who can open which portal. A couple has two rows, each with their own language.
create table public.memberships (
  creator_id uuid not null references public.creators on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  display_name text not null,
  language text check (language in ('en', 'es')),
  appearance text not null default 'system' check (appearance in ('system', 'light', 'dark')),
  notifications_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (creator_id, user_id)
);
create index on public.memberships (user_id);

create table public.brand_updates (
  id uuid primary key,
  creator_id uuid not null references public.creators on delete cascade,
  brand_name text not null check (length(brand_name) between 1 and 160),
  name_hidden boolean not null default false,   -- "A skincare brand": counted, but not named yet
  logo text,
  category text,
  source text not null default 'manager' check (source in ('manager', 'brand', 'agency', 'creator', 'referral', 'other')),
  status text not null check (status in ('researching', 'preparing', 'pitched', 'follow_up_sent', 'awaiting_response', 'interested',
    'negotiating', 'awaiting_approval', 'confirmed', 'in_progress', 'completed', 'declined', 'on_hold')),
  first_contact_on date,
  latest_activity_on date,
  next_step text,
  deliverables text,
  budget_amount numeric(12, 2) check (budget_amount >= 0),
  budget_currency text check (budget_currency ~ '^[A-Z]{3}$'),
  timeline text,
  public_note text,
  updated_at timestamptz not null default now(),
  unique (id, creator_id),
  check ((budget_amount is null) = (budget_currency is null))
);
create index on public.brand_updates (creator_id);

create table public.brand_events (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null,
  creator_id uuid not null,
  happened_on date not null,
  kind text not null check (kind in ('pitched', 'follow_up', 'replied', 'inbound', 'interested', 'negotiating', 'awaiting_approval',
    'confirmed', 'in_progress', 'completed', 'declined', 'note')),
  note text,
  -- Both columns together, so an event can never point to another creator's brand.
  foreign key (brand_id, creator_id) references public.brand_updates (id, creator_id) on delete cascade
);
create index on public.brand_events (creator_id, happened_on);

create table public.opportunities (
  id uuid primary key,
  creator_id uuid not null references public.creators on delete cascade,
  brand_name text not null,
  title text,
  overview text not null,
  compensation_amount numeric(12, 2) check (compensation_amount >= 0),
  compensation_currency text check (compensation_currency ~ '^[A-Z]{3}$'),
  compensation_note text,
  deliverables text,
  usage_rights text,
  exclusivity text,
  campaign_dates text,
  decide_by date,
  brief text,
  brief_path text,
  recommendation text,
  status text not null default 'open' check (status in ('open', 'closed')),
  outcome text,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, creator_id),
  check ((compensation_amount is null) = (compensation_currency is null))
);
create index on public.opportunities (creator_id);

-- An answer is an opinion for Michelle. It's never an acceptance, and nothing here sends anything to anyone.
create table public.opportunity_responses (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null,
  creator_id uuid not null,
  user_id uuid references auth.users on delete set null,
  author_name text not null,
  answer text not null check (answer in ('interested', 'not_interested', 'more_info', 'different_rate')),
  suggested_amount numeric(12, 2) check (suggested_amount > 0),
  suggested_currency text check (suggested_currency ~ '^[A-Z]{3}$'),
  comment text check (length(comment) <= 2000),
  created_at timestamptz not null default now(),
  foreign key (opportunity_id, creator_id) references public.opportunities (id, creator_id) on delete cascade
);
create index on public.opportunity_responses (opportunity_id, created_at);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creators on delete cascade,
  type text not null check (type in ('weekly', 'monthly', 'quarterly', 'annual', 'seasonal')),
  period_start date not null,
  period_end date not null,
  series text not null,                     -- 'weekly:2026-12-11': the same for every version, so ideas keep their marks
  version integer not null default 1 check (version >= 1),
  language text not null default 'en' check (language in ('en', 'es')),
  title text not null,
  subtitle text,
  summary text not null,
  research_from date,
  research_to date,
  content jsonb not null,                   -- the report file, already checked (contract/trend-report.schema.json)
  checksum text not null,
  change_note text,
  pdf_path text,
  created_by text,
  status text not null default 'scheduled' check (status in ('scheduled', 'published', 'superseded', 'unpublished', 'failed')),
  publish_at timestamptz not null default now(),
  published_at timestamptz,
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  check (period_end >= period_start),
  -- The same report can't be stored twice.
  unique (creator_id, type, period_start, period_end, version)
);
create index on public.reports (creator_id, period_end desc);
create index on public.reports (publish_at) where status = 'scheduled';

-- Every trend and idea of the published version, one row each, for search and filters.
create table public.report_items (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports on delete cascade,
  creator_id uuid not null references public.creators on delete cascade,
  series text not null,
  key text not null,
  position integer not null,
  kind text not null check (kind in ('trend', 'idea')),
  nature text not null check (nature in ('observed', 'prediction', 'suggestion')),
  name text not null,
  description text not null,
  platforms text[] not null default '{}',
  category text,
  pillar text,
  maturity text,
  confidence text,
  window_from date,
  window_to date,
  detail jsonb not null,
  unique (report_id, key)
);
create index on public.report_items (creator_id, series);

create table public.idea_feedback (
  creator_id uuid not null references public.creators on delete cascade,
  series text not null,
  item_key text not null,
  item_name text not null,
  state text not null check (state in ('interested', 'saved', 'planning', 'filmed', 'published', 'not_for_me')),
  content_url text check (content_url ~ '^https://' and length(content_url) <= 500),
  updated_by uuid references auth.users on delete set null,
  updated_at timestamptz not null default now(),
  primary key (creator_id, series, item_key)
);

create table public.report_marks (
  user_id uuid not null references auth.users on delete cascade,
  creator_id uuid not null references public.creators on delete cascade,
  series text not null,
  read_version integer,
  read_at timestamptz,
  bookmarked boolean not null default false,
  primary key (user_id, creator_id, series)
);

create table public.goals (
  id uuid primary key,
  creator_id uuid not null references public.creators on delete cascade,
  month date not null check (extract(day from month) = 1),
  owner text not null check (owner in ('manager', 'creator')),
  title text not null,
  detail text,
  metric text check (metric in ('brands_contacted', 'follow_ups', 'opportunities', 'negotiations')), -- counted from brand_events
  target integer check (target > 0),
  progress integer not null default 0 check (progress >= 0),
  due_on date,
  status text not null default 'open' check (status in ('open', 'done', 'moved')),
  position integer not null default 0,
  updated_at timestamptz not null default now()
);
create index on public.goals (creator_id, month);

create table public.goal_months (
  creator_id uuid not null references public.creators on delete cascade,
  month date not null check (extract(day from month) = 1),
  manager_reflection text,
  creator_reflection text check (length(creator_reflection) <= 4000),
  updated_at timestamptz not null default now(),
  primary key (creator_id, month)
);

create table public.meetings (
  id uuid primary key,
  creator_id uuid not null references public.creators on delete cascade,
  title text,
  starts_at timestamptz not null,
  minutes integer not null default 30 check (minutes between 5 and 480),
  status text not null default 'proposed' check (status in ('proposed', 'confirmed', 'done', 'cancelled')),
  agenda jsonb not null default '[]',
  notes text,
  join_url text check (join_url ~ '^https://'),
  updated_at timestamptz not null default now(),
  unique (id, creator_id)
);
create index on public.meetings (creator_id, starts_at);

create table public.action_items (
  id uuid primary key,
  creator_id uuid not null references public.creators on delete cascade,
  meeting_id uuid,
  owner text not null check (owner in ('manager', 'creator')),
  title text not null,
  due_on date,
  done_at timestamptz,
  position integer not null default 0,
  foreign key (meeting_id, creator_id) references public.meetings (id, creator_id) on delete cascade
);
create index on public.action_items (creator_id);

create table public.documents (
  id uuid primary key,
  creator_id uuid not null references public.creators on delete cascade,
  title text not null,
  kind text not null check (kind in ('website', 'media_kit', 'brand_kit', 'rate_card', 'social', 'analytics', 'brief', 'other')),
  note text,
  url text check (url ~ '^https://'),
  storage_path text,
  position integer not null default 0,
  updated_at timestamptz not null default now(),
  check ((url is null) <> (storage_path is null))
);
create index on public.documents (creator_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creators on delete cascade,
  subject text not null check (subject in ('idea', 'opportunity', 'goal', 'meeting', 'brand')),
  subject_id text not null,
  subject_label text not null,
  body text not null check (length(body) between 1 and 2000),
  author text not null check (author in ('creator', 'manager')),
  author_name text not null,
  user_id uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index on public.comments (creator_id, subject, subject_id, created_at);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creators on delete cascade,
  kind text not null check (kind in ('report', 'opportunity', 'meeting', 'reply')),
  title text not null,
  link text not null,
  created_at timestamptz not null default now()
);
create index on public.notifications (creator_id, created_at desc);

-- Only for Michelle. No creator can read these two.
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor text not null check (actor in ('creator', 'manager', 'schedule')),
  user_id uuid,
  creator_id uuid,                          -- no foreign key: the log outlives a deleted portal
  action text not null,
  entity text,
  entity_id text,
  detail jsonb not null default '{}'
);
create index on public.audit_log (creator_id, at desc);

create table public.sync_runs (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  creator_id uuid,
  kind text not null,
  ok boolean not null,
  counts jsonb not null default '{}',
  error text
);
