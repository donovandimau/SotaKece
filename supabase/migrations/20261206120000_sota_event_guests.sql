-- Sota Kece — event invite links for people without an account (6 December 2026, Ops task 2224).
-- The host of an event makes one invite link (/e/<token>). Anyone with the link can open a small public
-- page, answer yes / maybe / no with their name (email and phone are optional), choose a reminder, and
-- download the event for their own calendar (.ics, made in the browser). Sota Kece sends no emails or
-- texts: the reminder choice goes into the calendar file, and is stored so the host can see it.
--
-- Privacy rules, enforced here and tested in tests/event-guests-db.sql:
--   * Both new tables have row level security on, no policies and no grants: anon and members can only
--     reach them through the functions below.
--   * The link token is 64 hex characters from two random UUIDs (244 random bits), so it cannot be guessed.
--     A malformed or unknown token gets the same empty answer, so tokens cannot be probed.
--   * The public page gets the event and the number going / maybe. Never a guest's name, email or phone.
--   * A guest who answers gets a private key (kept on their phone) to change or remove their own answer.
--     Only a hash of that key is stored.
--   * Only the host sees the guest list, with contact details, through bv_event_guests.
--   * The host can turn the link off (a new link replaces the old one) at any time.

create table if not exists bulavata.event_links (
  event_id   bigint primary key references bulavata.events(id) on delete cascade,
  token      text not null unique check (token ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);

create table if not exists bulavata.event_guests (
  id         bigint generated always as identity primary key,
  event_id   bigint not null references bulavata.events(id) on delete cascade,
  key_hash   text not null unique check (key_hash ~ '^[a-f0-9]{64}$'),
  name       text not null check (length(name) between 1 and 60),
  email      text check (email is null or (length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  phone      text check (phone is null or phone ~ '^\+?[0-9 ()-]{6,24}$'),
  status     text not null check (status in ('going','maybe','no')),
  reminder   text not null default 'none' check (reminder in ('none','1h','1d','1w')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists event_guests_event_idx on bulavata.event_guests (event_id, created_at);

alter table bulavata.event_links enable row level security;
alter table bulavata.event_guests enable row level security;
revoke all on bulavata.event_links, bulavata.event_guests from public, anon, authenticated;

-- 64 hex characters from two random UUIDs.
create or replace function bulavata.event_token()
returns text language sql volatile set search_path = '' as $$
  select replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
$$;

create or replace function bulavata.event_key_hash(p_key text)
returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
$$;

-- ---------------------------------------------------------------- host: get (or make) the invite link
-- Errors: NOT_SIGNED_IN, NOT_HOST (also for an event that does not exist), EVENT_CANCELLED.
create or replace function public.bv_event_link(p_event bigint, p_new boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  e bulavata.events%rowtype;
  t text;
begin
  if me is null then raise exception 'NOT_SIGNED_IN'; end if;
  select * into e from bulavata.events where id = p_event;
  if not found or e.host <> me then raise exception 'NOT_HOST'; end if;
  if e.cancelled then raise exception 'EVENT_CANCELLED'; end if;
  if p_new then delete from bulavata.event_links where event_id = e.id; end if;
  select token into t from bulavata.event_links where event_id = e.id;
  if t is null then
    t := bulavata.event_token();
    insert into bulavata.event_links (event_id, token) values (e.id, t);
  end if;
  return jsonb_build_object('token', t, 'path', '/e/' || t);
end $$;

-- ---------------------------------------------------------------- host: turn the link off
create or replace function public.bv_event_link_off(p_event bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); begin
  if me is null then raise exception 'NOT_SIGNED_IN'; end if;
  if not exists (select 1 from bulavata.events where id = p_event and host = me) then raise exception 'NOT_HOST'; end if;
  delete from bulavata.event_links where event_id = p_event;
end $$;

-- ---------------------------------------------------------------- anyone with the link: open it
-- The event and the head counts. With the guest's own key, also their own answer (and nobody else's).
-- Null for anything that does not match.
create or replace function public.bv_event_guest_open(p_token text, p_key text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  e bulavata.events%rowtype;
  card jsonb;
  mine jsonb := null;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then return null; end if;
  select ev.* into e from bulavata.event_links l join bulavata.events ev on ev.id = l.event_id where l.token = p_token;
  if not found then return null; end if;
  if p_key is not null and p_key ~ '^[a-f0-9]{64}$' then
    select jsonb_build_object('name', g.name, 'email', g.email, 'phone', g.phone, 'status', g.status, 'reminder', g.reminder)
      into mine from bulavata.event_guests g where g.event_id = e.id and g.key_hash = bulavata.event_key_hash(p_key);
  end if;
  select jsonb_build_object(
      'title', e.title, 'about', e.about, 'place', e.place, 'starts_at', e.starts_at, 'ends_at', e.ends_at,
      'cancelled', e.cancelled,
      'open', not e.cancelled and coalesce(e.ends_at, e.starts_at + interval '3 hours') > now(),
      'host_name', coalesce(nullif(p.display_name, ''), p.handle), 'host_handle', p.handle, 'host_emoji', p.avatar_emoji,
      'going', (select count(*) from bulavata.event_rsvps r where r.event_id = e.id and r.status = 'going')
             + (select count(*) from bulavata.event_guests g where g.event_id = e.id and g.status = 'going'),
      'maybe', (select count(*) from bulavata.event_rsvps r where r.event_id = e.id and r.status = 'maybe')
             + (select count(*) from bulavata.event_guests g where g.event_id = e.id and g.status = 'maybe'),
      'mine', mine)
    into card from bulavata.profiles p where p.id = e.host;
  return card;
end $$;

-- ---------------------------------------------------------------- anyone with the link: answer
-- With no key (or a key that is not theirs) a new answer is made and a new key returned; with their key,
-- their own answer is changed. Errors: NOT_FOUND, EVENT_CLOSED, NAME_NEEDED, BAD_STATUS, BAD_REMINDER,
-- BAD_EMAIL, BAD_PHONE, EVENT_FULL (500 guest answers).
create or replace function public.bv_event_guest_rsvp(p_token text, p_name text, p_status text,
  p_reminder text default 'none', p_email text default null, p_phone text default null, p_key text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e bulavata.events%rowtype;
  n text := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 60);
  em text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  ph text := nullif(btrim(regexp_replace(coalesce(p_phone, ''), '\s+', ' ', 'g')), '');
  rem text := coalesce(nullif(p_reminder, ''), 'none');
  k text;
  gid bigint;
begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'NOT_FOUND'; end if;
  select ev.* into e from bulavata.event_links l join bulavata.events ev on ev.id = l.event_id where l.token = p_token;
  if not found then raise exception 'NOT_FOUND'; end if;
  if e.cancelled or coalesce(e.ends_at, e.starts_at + interval '3 hours') <= now() then raise exception 'EVENT_CLOSED'; end if;
  if n = '' then raise exception 'NAME_NEEDED'; end if;
  if p_status is null or p_status not in ('going','maybe','no') then raise exception 'BAD_STATUS'; end if;
  if rem not in ('none','1h','1d','1w') then raise exception 'BAD_REMINDER'; end if;
  if em is not null and (length(em) > 254 or em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then raise exception 'BAD_EMAIL'; end if;
  if ph is not null and ph !~ '^\+?[0-9 ()-]{6,24}$' then raise exception 'BAD_PHONE'; end if;
  if p_key is not null and p_key ~ '^[a-f0-9]{64}$' then
    update bulavata.event_guests set name = n, email = em, phone = ph, status = p_status, reminder = rem, updated_at = now()
      where event_id = e.id and key_hash = bulavata.event_key_hash(p_key)
      returning id into gid;
    if gid is not null then return jsonb_build_object('key', p_key, 'status', p_status, 'reminder', rem); end if;
  end if;
  if (select count(*) from bulavata.event_guests where event_id = e.id) >= 500 then raise exception 'EVENT_FULL'; end if;
  k := bulavata.event_token();
  insert into bulavata.event_guests (event_id, key_hash, name, email, phone, status, reminder)
    values (e.id, bulavata.event_key_hash(k), n, em, ph, p_status, rem);
  return jsonb_build_object('key', k, 'status', p_status, 'reminder', rem);
end $$;

-- ---------------------------------------------------------------- guest: remove my answer and my details
create or replace function public.bv_event_guest_forget(p_token text, p_key text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare gone integer; begin
  if p_token is null or p_token !~ '^[a-f0-9]{64}$' or p_key is null or p_key !~ '^[a-f0-9]{64}$' then return false; end if;
  delete from bulavata.event_guests g using bulavata.event_links l
    where l.token = p_token and g.event_id = l.event_id and g.key_hash = bulavata.event_key_hash(p_key);
  get diagnostics gone = row_count;
  return gone > 0;
end $$;

-- ---------------------------------------------------------------- host: who answered through the link
--   bv_event_guests(event) -> { link: '/e/<token>' or null, going, maybe, no,
--                               guests: [{name, email, phone, status, reminder, updated_at}] oldest first }
-- Errors: NOT_SIGNED_IN, NOT_HOST.
create or replace function public.bv_event_guests(p_event bigint)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); begin
  if me is null then raise exception 'NOT_SIGNED_IN'; end if;
  if not exists (select 1 from bulavata.events where id = p_event and host = me) then raise exception 'NOT_HOST'; end if;
  return jsonb_build_object(
    'link', (select '/e/' || l.token from bulavata.event_links l where l.event_id = p_event),
    'going', (select count(*) from bulavata.event_guests g where g.event_id = p_event and g.status = 'going'),
    'maybe', (select count(*) from bulavata.event_guests g where g.event_id = p_event and g.status = 'maybe'),
    'no', (select count(*) from bulavata.event_guests g where g.event_id = p_event and g.status = 'no'),
    'guests', coalesce((select jsonb_agg(jsonb_build_object('name', g.name, 'email', g.email, 'phone', g.phone,
                 'status', g.status, 'reminder', g.reminder, 'updated_at', g.updated_at) order by g.created_at, g.id)
               from bulavata.event_guests g where g.event_id = p_event), '[]'::jsonb));
end $$;

revoke execute on function
  bulavata.event_token(), bulavata.event_key_hash(text),
  public.bv_event_link(bigint, boolean), public.bv_event_link_off(bigint), public.bv_event_guests(bigint),
  public.bv_event_guest_open(text, text), public.bv_event_guest_rsvp(text, text, text, text, text, text, text),
  public.bv_event_guest_forget(text, text)
  from public, anon, authenticated;
grant execute on function public.bv_event_link(bigint, boolean), public.bv_event_link_off(bigint), public.bv_event_guests(bigint)
  to authenticated;
grant execute on function public.bv_event_guest_open(text, text), public.bv_event_guest_rsvp(text, text, text, text, text, text, text),
  public.bv_event_guest_forget(text, text)
  to anon, authenticated;
