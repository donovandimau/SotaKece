'use strict';
// Isolated synthetic Postgres fixture for event invite links (guests without an account);
// never connects to Supabase or a live DB.
// POSIX: NODE_PATH="$PWD/tests/talanoa-tools/node_modules" node tests/run-event-guests-db.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
// Roles, auth.uid, profiles and the events + RSVP tables exactly as 20261031140000_sota_social_plus.sql makes them.
const fixture=String.raw`
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA bulavata;
GRANT USAGE ON SCHEMA auth, bulavata, public TO anon,authenticated;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
 SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
$$;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated;
CREATE TABLE bulavata.profiles (
 id uuid PRIMARY KEY, handle text UNIQUE NOT NULL, display_name text NOT NULL DEFAULT '',
 avatar_emoji text DEFAULT '🌺', room_accent text NOT NULL DEFAULT '#4FA8D8', created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE bulavata.profiles ENABLE ROW LEVEL SECURITY;
CREATE TABLE bulavata.events (
  id bigint generated always as identity primary key,
  host uuid not null references bulavata.profiles(id) on delete cascade,
  crew_id bigint,
  title text not null check (length(title) between 1 and 120),
  about text check (length(about) <= 2000),
  place text check (length(place) <= 200),
  starts_at timestamptz not null,
  ends_at timestamptz,
  audience text not null default 'friends' check (audience in ('friends','close','crew')),
  created_at timestamptz not null default now(),
  cancelled boolean not null default false
);
CREATE TABLE bulavata.event_rsvps (
  event_id bigint not null references bulavata.events(id) on delete cascade,
  person uuid not null references bulavata.profiles(id) on delete cascade,
  status text not null check (status in ('going','maybe','no')),
  updated_at timestamptz not null default now(),
  primary key (event_id, person)
);
ALTER TABLE bulavata.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE bulavata.event_rsvps ENABLE ROW LEVEL SECURITY;
INSERT INTO bulavata.profiles(id,handle,display_name,avatar_emoji,room_accent) VALUES
 ('11111111-1111-1111-1111-111111111111','ana','Ana','🌺','#4FA8D8'),
 ('22222222-2222-2222-2222-222222222222','bo','Bo','🥥','#2A9D8F');
INSERT INTO bulavata.events(host,title,place,starts_at) VALUES
 ('11111111-1111-1111-1111-111111111111','Lovo at the beach','Natadola',now()+interval '2 days');
INSERT INTO bulavata.events(host,title,starts_at,ends_at) VALUES
 ('11111111-1111-1111-1111-111111111111','Last week''s talanoa',now()-interval '7 days',now()-interval '7 days'+interval '2 hours');
INSERT INTO bulavata.event_rsvps(event_id,person,status) VALUES (1,'11111111-1111-1111-1111-111111111111','going');
`;
const checks=results=>results.flatMap(r=>r.rows||[]).flatMap(row=>Object.values(row)).filter(v=>typeof v==='string'&&v.startsWith('PASS '));
(async()=>{
 const db=new PGlite();
 try {
  await db.exec(fixture);
  await db.exec(read('supabase/migrations/20261206120000_sota_event_guests.sql'));
await db.exec(read('supabase/migrations/20261206150000_sota_event_guests_hardening.sql'));
  const out=checks(await db.exec(read('tests/event-guests-db.sql')));
  for(const c of out)process.stdout.write(c+'\n');
  assert.ok(out.length>=30&&out.includes('PASS suite completed'),'Expected the full event guests SQL suite to execute');
  process.stdout.write(`Event guests isolated Postgres: ${out.length} SQL checks passed.\n`);
 } finally {await db.close();}
})().catch(error=>{process.stderr.write((error.stack||String(error))+'\n');process.exitCode=1;});
