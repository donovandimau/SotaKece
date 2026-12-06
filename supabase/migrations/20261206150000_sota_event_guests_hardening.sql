-- Sota Kece — invite link hardening after the 6 December 2026 red team (follows 20261206120000_sota_event_guests.sql).
--
-- What was wrong: anyone holding an invite link could post hundreds of made-up answers in a few seconds.
-- That filled the 500-answer cap for good (real guests then got EVENT_FULL), inflated the "N going" count,
-- and the host had no way to take a guest off the list.
--
-- What this changes:
--   * Each new answer remembers which link it came through (link_token). The 500 cap now counts answers
--     through the current link only, so a host who sees junk can press "New link": the old link stops
--     working and the new one starts with room for real guests. A hard ceiling of 2000 answers per event
--     still bounds storage.
--   * At most 20 new answers a minute per event (changing your own answer is not limited). The check takes
--     a lock on the event first, so answers sent at the same moment cannot slip past it. Error: TOO_MANY.
--   * bv_event_guest_remove(event, guest id): the host (and only the host) takes one guest off the list.
--   * bv_event_guests now returns each guest's id so the host's screen can offer "Remove".
-- Tested in tests/event-guests-db.sql.

alter table bulavata.event_guests add column if not exists link_token text;
create index if not exists event_guests_link_idx on bulavata.event_guests (link_token) where link_token is not null;

-- ---------------------------------------------------------------- anyone with the link: answer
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
  -- One new answer at a time per event, so the limits below cannot be raced.
  perform pg_advisory_xact_lock(hashtextextended('bv_event_guest:' || e.id::text, 0));
  if (select count(*) from bulavata.event_guests
        where event_id = e.id and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'TOO_MANY';
  end if;
  if (select count(*) from bulavata.event_guests where event_id = e.id and link_token = p_token) >= 500
     or (select count(*) from bulavata.event_guests where event_id = e.id) >= 2000 then
    raise exception 'EVENT_FULL';
  end if;
  k := bulavata.event_token();
  insert into bulavata.event_guests (event_id, key_hash, name, email, phone, status, reminder, link_token)
    values (e.id, bulavata.event_key_hash(k), n, em, ph, p_status, rem, p_token);
  return jsonb_build_object('key', k, 'status', p_status, 'reminder', rem);
end $$;

-- ---------------------------------------------------------------- host: take one guest off the list
-- True when a guest was removed, false when that guest is not on this event. Errors: NOT_SIGNED_IN, NOT_HOST.
create or replace function public.bv_event_guest_remove(p_event bigint, p_guest bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); gone integer; begin
  if me is null then raise exception 'NOT_SIGNED_IN'; end if;
  if not exists (select 1 from bulavata.events where id = p_event and host = me) then raise exception 'NOT_HOST'; end if;
  delete from bulavata.event_guests where id = p_guest and event_id = p_event;
  get diagnostics gone = row_count;
  return gone > 0;
end $$;

-- ---------------------------------------------------------------- host: who answered (now with ids)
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
    'guests', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'email', g.email, 'phone', g.phone,
                 'status', g.status, 'reminder', g.reminder, 'updated_at', g.updated_at) order by g.created_at, g.id)
               from bulavata.event_guests g where g.event_id = p_event), '[]'::jsonb));
end $$;

revoke execute on function public.bv_event_guest_remove(bigint, bigint),
  public.bv_event_guest_rsvp(text, text, text, text, text, text, text), public.bv_event_guests(bigint)
  from public, anon, authenticated;
grant execute on function public.bv_event_guest_remove(bigint, bigint), public.bv_event_guests(bigint) to authenticated;
grant execute on function public.bv_event_guest_rsvp(text, text, text, text, text, text, text) to anon, authenticated;
