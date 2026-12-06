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
