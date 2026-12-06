-- Synthetic local fixture only; run with node tests/run-event-guests-db.cjs.
-- Ana hosts event 1 (in two days) and event 2 (last week). Bo is another member. Guests have no account.
BEGIN;
CREATE FUNCTION pg_temp.ok(p_value boolean,p_label text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
 IF p_value IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAIL %',p_label; END IF;
 RETURN 'PASS '||p_label;
END; $$;
CREATE FUNCTION pg_temp.fails(p_sql text,p_msg text,p_label text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
 BEGIN
  EXECUTE p_sql;
 EXCEPTION WHEN OTHERS THEN
  IF position(p_msg in SQLERRM)=0 AND SQLSTATE<>p_msg THEN RAISE EXCEPTION 'FAIL %: expected %, got % (%)',p_label,p_msg,SQLSTATE,SQLERRM; END IF;
  RETURN 'PASS '||p_label;
 END;
 RAISE EXCEPTION 'FAIL %: expected error %',p_label,p_msg;
END; $$;
CREATE FUNCTION pg_temp.as_member(p_who text) RETURNS void LANGUAGE sql AS $$
 SELECT set_config('request.jwt.claim.sub',
  CASE p_who WHEN 'ana' THEN '11111111-1111-1111-1111-111111111111'
             WHEN 'bo'  THEN '22222222-2222-2222-2222-222222222222' ELSE '' END,true);
$$;
CREATE TABLE pg_temp.keep(name text PRIMARY KEY, value text);
GRANT ALL ON pg_temp.keep TO anon, authenticated;

-- the host makes the link
SET ROLE authenticated; SELECT pg_temp.as_member('ana');
INSERT INTO pg_temp.keep SELECT 'tok', public.bv_event_link(1)->>'token';
SELECT pg_temp.ok((SELECT value ~ '^[a-f0-9]{64}$' FROM pg_temp.keep WHERE name='tok'),'an event link token is 64 hex characters');
SELECT pg_temp.ok((public.bv_event_link(1)->>'token')=(SELECT value FROM pg_temp.keep WHERE name='tok'),'asking again gives the same link');
SELECT pg_temp.ok((public.bv_event_link(1)->>'path')='/e/'||(SELECT value FROM pg_temp.keep WHERE name='tok'),'the link is on the /e/<token> path');
SELECT pg_temp.as_member('bo');
SELECT pg_temp.fails($$SELECT public.bv_event_link(1)$$,'NOT_HOST','another member cannot make a link for Ana''s event');
SELECT pg_temp.fails($$SELECT public.bv_event_guests(1)$$,'NOT_HOST','another member cannot see Ana''s guest list');
SELECT pg_temp.fails($$SELECT public.bv_event_link_off(1)$$,'NOT_HOST','another member cannot turn Ana''s link off');
SELECT pg_temp.fails($$SELECT public.bv_event_link(999)$$,'NOT_HOST','an event that does not exist answers like someone else''s');
SELECT pg_temp.fails($$SELECT count(*) FROM bulavata.event_links$$,'42501','members cannot read the links table');
SELECT pg_temp.fails($$SELECT count(*) FROM bulavata.event_guests$$,'42501','members cannot read the guests table');
SELECT pg_temp.as_member('');
SELECT pg_temp.fails($$SELECT public.bv_event_link(1)$$,'NOT_SIGNED_IN','signed out cannot make a link');
RESET ROLE;

-- a guest without an account opens the link
SET ROLE anon; SELECT set_config('request.jwt.claim.sub','',true);
SELECT pg_temp.fails($$SELECT count(*) FROM bulavata.event_guests$$,'42501','anon cannot read the guests table');
SELECT pg_temp.fails($$SELECT count(*) FROM bulavata.event_links$$,'42501','anon cannot read the links table');
SELECT pg_temp.fails($$SELECT public.bv_event_link(1)$$,'42501','anon cannot call the host functions');
SELECT pg_temp.fails($$SELECT public.bv_event_guests(1)$$,'42501','anon cannot call the guest list');
SELECT pg_temp.ok(public.bv_event_guest_open('nope') IS NULL,'a malformed token opens nothing');
SELECT pg_temp.ok(public.bv_event_guest_open(repeat('a',64)) IS NULL,'an unknown token opens nothing');
SELECT pg_temp.ok((public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='tok'))->>'title')='Lovo at the beach','the link shows the event');
SELECT pg_temp.ok((public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='tok'))->>'host_name')='Ana','and who is hosting');
SELECT pg_temp.ok((public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='tok'))->>'going')='1','the host counts as going');
SELECT pg_temp.ok((public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='tok'))->>'open')='true','an upcoming event is open for answers');

-- guest Mere answers going with contact details and a reminder
INSERT INTO pg_temp.keep SELECT 'mere', public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),'  Mere   T ','going','1d',' Mere@Example.com ','+679 999 1234')->>'key';
SELECT pg_temp.ok((SELECT value ~ '^[a-f0-9]{64}$' FROM pg_temp.keep WHERE name='mere'),'the guest gets a private 64 hex key');
-- guest Sai answers maybe, no contact details
INSERT INTO pg_temp.keep SELECT 'sai', public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),'Sai','maybe')->>'key';
SELECT pg_temp.ok((public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='tok'))->>'going')='2','guests going are counted');
SELECT pg_temp.ok((public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='tok'))->>'maybe')='1','guests maybe are counted');
SELECT pg_temp.ok(public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='tok'))->'mine'='null'::jsonb,'without a key nobody''s answer is shown');
SELECT pg_temp.ok(public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='tok'))::text !~ 'Mere|example|679','the public answer never holds another guest''s name, email or phone');
SELECT pg_temp.ok((public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='tok'),(SELECT value FROM pg_temp.keep WHERE name='sai'))->'mine'->>'name')='Sai','with her key Sai sees her own answer');
SELECT pg_temp.ok(public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='tok'),(SELECT value FROM pg_temp.keep WHERE name='sai'))::text !~ 'Mere|example|679','and still nothing of Mere''s');
SELECT pg_temp.ok((public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='tok'),(SELECT value FROM pg_temp.keep WHERE name='mere'))->'mine'->>'email')='mere@example.com','Mere sees her own email, tidied');
-- changing an answer with the key
SELECT pg_temp.ok((public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),'Sai','no','none',NULL,NULL,(SELECT value FROM pg_temp.keep WHERE name='sai'))->>'key')=(SELECT value FROM pg_temp.keep WHERE name='sai'),'Sai changes her answer with her key');
SELECT pg_temp.ok((public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='tok'))->>'maybe')='0','her changed answer replaces the old one');
-- a key that is not hers makes a new answer, it does not take over someone else's
SELECT pg_temp.ok((public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),'Tomasi','maybe','none',NULL,NULL,repeat('b',64))->>'key')<>repeat('b',64),'a made-up key gets a new answer and a new key');
-- bad input
SELECT pg_temp.fails($$SELECT public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),'   ','going')$$,'NAME_NEEDED','a name is needed');
SELECT pg_temp.fails($$SELECT public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),'X','yes')$$,'BAD_STATUS','only going, maybe or no');
SELECT pg_temp.fails($$SELECT public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),'X','going','5m')$$,'BAD_REMINDER','only the listed reminders');
SELECT pg_temp.fails($$SELECT public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),'X','going','none','not-an-email')$$,'BAD_EMAIL','a bad email is refused');
SELECT pg_temp.fails($$SELECT public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),'X','going','none',NULL,'<script>')$$,'BAD_PHONE','a bad phone is refused');
SELECT pg_temp.fails($$SELECT public.bv_event_guest_rsvp(repeat('c',64),'X','going')$$,'NOT_FOUND','an unknown link cannot be answered');
SELECT pg_temp.ok((public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),repeat('n',200),'no')->>'key') IS NOT NULL,'a long name is accepted and cut');
-- forgetting
SELECT pg_temp.ok(public.bv_event_guest_forget((SELECT value FROM pg_temp.keep WHERE name='tok'),repeat('d',64))=false,'a wrong key removes nothing');
RESET ROLE;

-- the host sees the guests with their details; the long name was cut to 60
SET ROLE authenticated; SELECT pg_temp.as_member('ana');
SELECT pg_temp.ok(jsonb_array_length(public.bv_event_guests(1)->'guests')=4,'the host sees all four guest answers');
SELECT pg_temp.ok((SELECT x->>'email' FROM jsonb_array_elements(public.bv_event_guests(1)->'guests') x WHERE x->>'name'='Mere T')='mere@example.com','the host sees Mere''s email (name spaces tidied)');
SELECT pg_temp.ok((SELECT x->>'phone' FROM jsonb_array_elements(public.bv_event_guests(1)->'guests') x WHERE x->>'name'='Mere T')='+679 999 1234','and her phone');
SELECT pg_temp.ok((SELECT x->>'reminder' FROM jsonb_array_elements(public.bv_event_guests(1)->'guests') x WHERE x->>'name'='Mere T')='1d','and the reminder she chose');
SELECT pg_temp.ok((SELECT max(length(x->>'name')) FROM jsonb_array_elements(public.bv_event_guests(1)->'guests') x)=60,'names are at most 60 characters');
SELECT pg_temp.ok((public.bv_event_guests(1)->>'going')='1' AND (public.bv_event_guests(1)->>'no')='2' AND (public.bv_event_guests(1)->>'maybe')='1','the host sees the guest counts');
RESET ROLE;
SELECT pg_temp.ok((SELECT count(*) FROM bulavata.event_rsvps WHERE event_id=1)=1,'guests never become member RSVP rows');
SELECT pg_temp.ok((SELECT count(*) FROM bulavata.event_guests WHERE key_hash IN (SELECT value FROM pg_temp.keep))=0,'only a hash of each key is stored, never the key');

-- Red team, 6 Dec 2026 (20261206150000_sota_event_guests_hardening.sql): the host removes junk answers,
-- new answers are limited to 20 a minute, and the 500 cap counts the current link only.
-- Run inside a savepoint so the rest of this suite sees the same four guests.
SAVEPOINT hardening;
SET ROLE authenticated; SELECT pg_temp.as_member('ana');
SELECT pg_temp.ok((SELECT bool_and((x->>'id') ~ '^[0-9]+$') FROM jsonb_array_elements(public.bv_event_guests(1)->'guests') x),'the host''s guest list carries an id for each guest');
INSERT INTO pg_temp.keep SELECT 'tomasi_id', x->>'id' FROM jsonb_array_elements(public.bv_event_guests(1)->'guests') x WHERE x->>'name'='Tomasi';
SELECT pg_temp.as_member('bo');
SELECT pg_temp.fails($$SELECT public.bv_event_guest_remove(1,(SELECT value::bigint FROM pg_temp.keep WHERE name='tomasi_id'))$$,'NOT_HOST','another member cannot remove Ana''s guests');
SELECT pg_temp.as_member('');
SELECT pg_temp.fails($$SELECT public.bv_event_guest_remove(1,(SELECT value::bigint FROM pg_temp.keep WHERE name='tomasi_id'))$$,'NOT_SIGNED_IN','signed out cannot remove guests');
SELECT pg_temp.as_member('ana');
SELECT pg_temp.ok(public.bv_event_guest_remove(2,(SELECT value::bigint FROM pg_temp.keep WHERE name='tomasi_id'))=false,'a guest of another event is not removed through this one');
SELECT pg_temp.ok(public.bv_event_guest_remove(1,(SELECT value::bigint FROM pg_temp.keep WHERE name='tomasi_id'))=true,'the host removes Tomasi');
SELECT pg_temp.ok(public.bv_event_guest_remove(1,(SELECT value::bigint FROM pg_temp.keep WHERE name='tomasi_id'))=false,'removing him again removes nothing');
SELECT pg_temp.ok(jsonb_array_length(public.bv_event_guests(1)->'guests')=3,'three guests are left');
RESET ROLE;
SET ROLE anon; SELECT set_config('request.jwt.claim.sub','',true);
SELECT pg_temp.fails($$SELECT public.bv_event_guest_remove(1,1)$$,'42501','anon cannot call guest remove');
-- 3 answers so far this minute (the test runs in one moment); 17 more reach 20, the 21st is refused
DO $$ BEGIN FOR i IN 1..17 LOOP PERFORM public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),'Spam '||i,'going'); END LOOP; END $$;
SELECT pg_temp.fails($$SELECT public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),'Spam 18','going')$$,'TOO_MANY','more than 20 new answers in a minute are refused');
SELECT pg_temp.ok((public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),'Sai','going','none',NULL,NULL,(SELECT value FROM pg_temp.keep WHERE name='sai'))->>'status')='going','changing your own answer is not limited');
RESET ROLE;
-- an hour later, the link already has 500 answers
UPDATE bulavata.event_guests SET created_at = now() - interval '1 hour' WHERE event_id=1;
INSERT INTO bulavata.event_guests (event_id, key_hash, name, status, link_token, created_at)
  SELECT 1, encode(sha256(convert_to('junk'||i,'UTF8')),'hex'), 'Junk '||i, 'going', (SELECT value FROM pg_temp.keep WHERE name='tok'), now() - interval '1 hour'
  FROM generate_series(1, 500 - (SELECT count(*)::int FROM bulavata.event_guests WHERE event_id=1 AND link_token=(SELECT value FROM pg_temp.keep WHERE name='tok'))) i;
SET ROLE anon; SELECT set_config('request.jwt.claim.sub','',true);
SELECT pg_temp.fails($$SELECT public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),'Late','going')$$,'EVENT_FULL','500 answers through one link fill it');
RESET ROLE;
SET ROLE authenticated; SELECT pg_temp.as_member('ana');
INSERT INTO pg_temp.keep SELECT 'tok_fresh', public.bv_event_link(1,true)->>'token';
RESET ROLE;
SET ROLE anon; SELECT set_config('request.jwt.claim.sub','',true);
SELECT pg_temp.ok((public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok_fresh'),'Real guest','going')->>'key') IS NOT NULL,'a new link has room for real guests again');
RESET ROLE;
-- the hard ceiling of 2000 per event still holds
INSERT INTO bulavata.event_guests (event_id, key_hash, name, status, created_at)
  SELECT 1, encode(sha256(convert_to('old'||i,'UTF8')),'hex'), 'Old '||i, 'no', now() - interval '1 hour'
  FROM generate_series(1, 2000 - (SELECT count(*)::int FROM bulavata.event_guests WHERE event_id=1)) i;
SET ROLE anon; SELECT set_config('request.jwt.claim.sub','',true);
SELECT pg_temp.fails($$SELECT public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok_fresh'),'One more','going')$$,'EVENT_FULL','an event never holds more than 2000 guest answers');
RESET ROLE;
ROLLBACK TO SAVEPOINT hardening;
RESET ROLE;
DELETE FROM pg_temp.keep WHERE name IN ('tomasi_id','tok_fresh');


-- Mere removes her answer and details
SET ROLE anon; SELECT set_config('request.jwt.claim.sub','',true);
SELECT pg_temp.ok(public.bv_event_guest_forget((SELECT value FROM pg_temp.keep WHERE name='tok'),(SELECT value FROM pg_temp.keep WHERE name='mere'))=true,'Mere removes her answer with her key');
RESET ROLE;
SELECT pg_temp.ok((SELECT count(*) FROM bulavata.event_guests WHERE email='mere@example.com')=0,'and her email is gone');

-- a new link replaces the old one; turning it off closes it
SET ROLE authenticated; SELECT pg_temp.as_member('ana');
INSERT INTO pg_temp.keep SELECT 'tok2', public.bv_event_link(1,true)->>'token';
SELECT pg_temp.ok((SELECT value FROM pg_temp.keep WHERE name='tok2')<>(SELECT value FROM pg_temp.keep WHERE name='tok'),'a new link is a different token');
SELECT pg_temp.ok(jsonb_array_length(public.bv_event_guests(1)->'guests')=3,'guest answers stay when the link is replaced');
RESET ROLE;
SET ROLE anon; SELECT set_config('request.jwt.claim.sub','',true);
SELECT pg_temp.ok(public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='tok')) IS NULL,'the old link no longer opens');
SELECT pg_temp.fails($$SELECT public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='tok'),'X','going')$$,'NOT_FOUND','and cannot be answered');
RESET ROLE;
SET ROLE authenticated; SELECT pg_temp.as_member('ana');
SELECT public.bv_event_link_off(1);
SELECT pg_temp.ok(public.bv_event_guests(1)->'link'='null'::jsonb,'turned off, the host has no link');
-- past and cancelled events
INSERT INTO pg_temp.keep SELECT 'past', public.bv_event_link(2)->>'token';
RESET ROLE;
SET ROLE anon; SELECT set_config('request.jwt.claim.sub','',true);
SELECT pg_temp.ok(public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='tok2')) IS NULL,'a turned-off link opens nothing');
SELECT pg_temp.ok((public.bv_event_guest_open((SELECT value FROM pg_temp.keep WHERE name='past'))->>'open')='false','a past event shows but is closed');
SELECT pg_temp.fails($$SELECT public.bv_event_guest_rsvp((SELECT value FROM pg_temp.keep WHERE name='past'),'X','going')$$,'EVENT_CLOSED','a past event cannot be answered');
RESET ROLE;
UPDATE bulavata.events SET cancelled=true WHERE id=1;
SET ROLE authenticated; SELECT pg_temp.as_member('ana');
SELECT pg_temp.fails($$SELECT public.bv_event_link(1)$$,'EVENT_CANCELLED','no new link for a cancelled event');
RESET ROLE;

-- deleting the event deletes its links and guest answers
DELETE FROM bulavata.events WHERE id=1;
SELECT pg_temp.ok((SELECT count(*) FROM bulavata.event_guests WHERE event_id=1)=0,'deleting an event deletes its guest answers');

SELECT 'PASS suite completed';
ROLLBACK;
