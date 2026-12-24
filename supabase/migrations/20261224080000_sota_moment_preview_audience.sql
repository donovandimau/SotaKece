-- Keep the author/audience predicate private. The invoker view's SELECT policy
-- can ask only about a stored row. A hidden or missing ID always returns false.
revoke execute on function bulavata.can_see_moment(uuid, text) from public, anon, authenticated;

create function bulavata.can_read_moment_id(p_moment bigint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from bulavata.moments as m
    where m.id = p_moment and bulavata.can_see_moment(m.author, m.audience)
  );
$$;
revoke all on function bulavata.can_read_moment_id(bigint) from public, anon, authenticated, service_role;
grant execute on function bulavata.can_read_moment_id(bigint) to authenticated;

-- The author's INSERT ... RETURNING runs before a stable function sees the new row.
alter policy m_read on bulavata.moments to authenticated
  using (author = (select auth.uid()) or bulavata.can_read_moment_id(id));

-- Older clients must observe the same audience as the current feed.
CREATE OR REPLACE FUNCTION public.bv_moments_feed(lim integer DEFAULT 60)
 RETURNS TABLE(id bigint, author uuid, handle text, display_name text, avatar_emoji text, accent text, body text, media_url text, caption text, created_at timestamp with time zone, luv_count bigint, i_luvd boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with page as (
    select m.id, m.author, m.body, m.media_url, m.caption, m.created_at, m.luv_count
    from bulavata.moments m
    where m.author in (select c.id from bulavata.my_circle() c)
      and bulavata.can_see_moment(m.author, m.audience)
    order by m.created_at desc
    limit lim),
  mine as (
    select l.target_id from bulavata.luv l
    where l.giver = (select auth.uid()) and l.target_kind = 'moment'
      and l.target_id in (select page.id from page))
  select x.id, x.author, pr.handle, pr.display_name, pr.avatar_emoji, pr.room_accent,
         x.body, x.media_url, x.caption, x.created_at, x.luv_count::bigint,
         exists (select 1 from mine where mine.target_id = x.id)
  from page x join bulavata.profiles pr on pr.id = x.author
  order by x.created_at desc
$function$;

-- A repost has its own audience. Check the original before serializing any of it.
CREATE OR REPLACE FUNCTION public.bv_moments_feed2(lim integer DEFAULT 60)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with page as (
    select m.* from bulavata.moments m
    where (m.author = (select auth.uid()) or m.author in (select c.id from bulavata.my_circle() c))
      and bulavata.can_see_moment(m.author, m.audience)
    order by m.created_at desc limit lim)
  select coalesce((select jsonb_agg(jsonb_build_object(
      'id', x.id, 'author', x.author, 'handle', pr.handle, 'display_name', pr.display_name, 'avatar_emoji', pr.avatar_emoji,
      'accent', pr.room_accent, 'body', x.body, 'media_url', x.media_url, 'caption', x.caption, 'created_at', x.created_at,
      'audience', x.audience, 'edited_at', x.edited_at, 'edit_count', x.edit_count,
      'luv_count', x.luv_count,
      'i_luvd', exists (select 1 from bulavata.luv l where l.giver = (select auth.uid()) and l.target_kind = 'moment' and l.target_id = x.id),
      'reactions', bulavata.reaction_summary('moment', x.id),
      'comment_count', (select count(*) from bulavata.comments c where c.target_kind = 'moment' and c.target_id = x.id and not c.deleted),
      'bookmarked', exists (select 1 from bulavata.bookmarks b where b.owner = (select auth.uid()) and b.target_kind = 'moment' and b.target_id = x.id),
      'repost_count', (select count(*) from bulavata.moments r where r.repost_of = x.id
                       and bulavata.can_see_moment(r.author, r.audience)),
      'poll', bulavata.poll_json(x.id),
      'repost', (select case when bulavata.can_see_moment(o.author, o.audience) then
                   jsonb_build_object('id', o.id, 'body', o.body, 'media_url', o.media_url, 'created_at', o.created_at,
                   'handle', op.handle, 'display_name', op.display_name, 'avatar_emoji', op.avatar_emoji, 'accent', op.room_accent,
                   'visible', true)
                 else jsonb_build_object('visible', false) end
                 from bulavata.moments o join bulavata.profiles op on op.id = o.author where o.id = x.repost_of)
    ) order by x.created_at desc)
    from page x join bulavata.profiles pr on pr.id = x.author), '[]'::jsonb);
$function$;
