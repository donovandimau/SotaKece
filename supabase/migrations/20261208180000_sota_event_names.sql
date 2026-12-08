-- Sota Kece usage event names (Ops task 2449, owner yes 8 Dec 2026).
-- public.track() silently drops any name missing from public.event_names. The sign-up funnel steps
-- (sent since 14 Nov 2026) and the new guest example-room events were never stored. Register them.
-- Props carry fixed words and counts only: never an email, name, handle, user id, error text or typed search.
insert into public.event_names (name, description) values
  ('signup_open',            'Sota Kece: sign-in or sign-up sheet opened (props: mode up|in)'),
  ('signup_provider',        'Sota Kece: a sign-up way was chosen (props: provider)'),
  ('signup_signed_in',       'Sota Kece: back signed in from Google or Facebook (props: provider, new_account 0|1)'),
  ('signup_account_created', 'Sota Kece: a new account was made through Google or Facebook (props: provider)'),
  ('signup_space_setup',     'Sota Kece: a new member finished setting up their space (props: via email|room)'),
  ('signup_error',           'Sota Kece: a sign-up step failed (props: provider, step; never the error text)'),
  ('sota_guest_theme',       'Sota Kece example room: a guest tried a room theme (props: group, via tab|search|list)'),
  ('sota_guest_search',      'Sota Kece example room: a theme search settled (props: results 0-20; never the words typed)'),
  ('sota_guest_wave',        'Sota Kece example room: a guest said bula to a Tanoa 8 mate (props: waves so far)'),
  ('sota_guest_uro',         'Sota Kece example room: a guest gave or took back Uro on a note (props: on 1|0)'),
  ('sota_guest_join',        'Sota Kece example room: the join invite after a wave or Uro (props: act shown|join|not_now, from wave|uro)')
on conflict (name) do nothing;
