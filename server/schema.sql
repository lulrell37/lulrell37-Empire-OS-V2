-- Empire OS backend schema. Idempotent — runs on every boot.

-- Generic last-write-wins row store. The server never needs to know the shape
-- of any app table: the whole row is a JSON blob keyed by (table_name, sync_id),
-- where sync_id is a uuid the client generates. `deleted` rows are tombstones.
--
-- `updated_at` is the client's clock (used for LWW conflict resolution).
-- `server_seq` is a server-authoritative monotonic counter bumped on every
-- write — clients pull by server_seq so cross-device clock skew can't hide rows.
CREATE SEQUENCE IF NOT EXISTS sync_seq;
CREATE TABLE IF NOT EXISTS sync_rows (
  table_name text   NOT NULL,
  sync_id    text   NOT NULL,
  data       jsonb  NOT NULL DEFAULT '{}'::jsonb,
  updated_at bigint NOT NULL DEFAULT 0,
  deleted    boolean NOT NULL DEFAULT false,
  server_seq bigint NOT NULL DEFAULT nextval('sync_seq'),
  PRIMARY KEY (table_name, sync_id)
);
-- Migration for databases created before server_seq existed (phase 1).
ALTER TABLE sync_rows ADD COLUMN IF NOT EXISTS server_seq bigint NOT NULL DEFAULT nextval('sync_seq');
DROP INDEX IF EXISTS sync_rows_updated_idx;
CREATE INDEX IF NOT EXISTS sync_rows_seq_idx ON sync_rows (server_seq);

-- Registered Expo push tokens (one row per device).
CREATE TABLE IF NOT EXISTS devices (
  push_token    text PRIMARY KEY,
  platform      text,
  registered_at bigint NOT NULL
);

-- De-dupe guard for the scheduled nudge sender.
CREATE TABLE IF NOT EXISTS push_log (
  nudge_key text PRIMARY KEY,
  sent_at   bigint NOT NULL
);

-- Google OAuth refresh token, stored so the server can make Gmail/Calendar
-- calls on a schedule later. Single owner -> single row.
CREATE TABLE IF NOT EXISTS google_tokens (
  id            int PRIMARY KEY DEFAULT 1,
  refresh_token text,
  updated_at    bigint
);

-- TradeLocker login, so the server-side T.A.L.O.N. auto-trade / W.I.R.E. news-
-- trade crons can reach the account without the app open. Single owner ->
-- single row, same shape as the app's SecureStore record (see
-- src/services/keyStore.js saveTradeCreds). The app posts this on TradeLocker
-- connect / backend connect / app start, and deletes it on disconnect.
CREATE TABLE IF NOT EXISTS trade_creds (
  id         int PRIMARY KEY DEFAULT 1,
  email      text,
  password   text,
  server     text,
  env        text,
  updated_at bigint
);

-- Telegram <-> persona conversation. Each persona runs its own bot
-- (server/personaRuntime.js); this is its chat history with the owner there,
-- independent of the in-app persona chat and of the other bots. One row per
-- message, tagged with the persona whose bot it belongs to.
CREATE TABLE IF NOT EXISTS tg_messages (
  id      bigserial PRIMARY KEY,
  persona text   NOT NULL DEFAULT 'ara',
  role    text   NOT NULL,          -- 'user' | 'assistant'
  content text   NOT NULL,
  ts      bigint NOT NULL
);
ALTER TABLE tg_messages ADD COLUMN IF NOT EXISTS persona text NOT NULL DEFAULT 'ara';
DROP INDEX IF EXISTS tg_messages_ts_idx;
CREATE INDEX IF NOT EXISTS tg_messages_persona_idx ON tg_messages (persona, id DESC);

-- De-dupe for Telegram webhook retries — Telegram re-delivers an update until it
-- gets a 200, and a slow persona turn can outlast that. update_ids are per-bot,
-- so the key is '<persona>:<update_id>'. Recreate the table if it still has the
-- old single-column primary key.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tg_seen' AND column_name = 'update_id') THEN
    DROP TABLE tg_seen;
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS tg_seen (
  seen_key text   PRIMARY KEY,      -- '<persona>:<update_id>'
  seen_at  bigint NOT NULL
);

-- Telegram actions waiting on the owner's tap — a persona proposed something
-- that shouldn't fire unconfirmed (send an email, delete an event or a Drive
-- file). The bot shows Confirm / Cancel buttons; the callback runs or drops it.
CREATE TABLE IF NOT EXISTS tg_pending (
  id         text   PRIMARY KEY,
  persona    text   NOT NULL,
  kind       text   NOT NULL,
  label      text   NOT NULL,
  detail     text   NOT NULL DEFAULT '',
  payload    jsonb  NOT NULL DEFAULT '{}'::jsonb,
  created_at bigint NOT NULL,
  resolved   text                    -- null while waiting; 'done' | 'cancelled' | 'failed'
);

-- Timed reminders A.R.A. sets from Telegram ([REMIND_ME: what | YYYY-MM-DD HH:MM]).
-- The reminder cron pushes each one to the phone (and A.R.A.'s Telegram bot)
-- once due_at passes, then stamps sent_at.
CREATE TABLE IF NOT EXISTS reminders (
  id         text   PRIMARY KEY,
  persona    text   NOT NULL DEFAULT 'ara',
  text       text   NOT NULL,
  due_at     bigint NOT NULL,
  created_at bigint NOT NULL,
  sent_at    bigint
);
CREATE INDEX IF NOT EXISTS reminders_due_idx ON reminders (due_at) WHERE sent_at IS NULL;

-- The website desk's pages (server/siteDesk.js): one row per business, served at /sites/<slug>.
CREATE TABLE IF NOT EXISTS demo_sites (
  slug       text PRIMARY KEY,
  data       jsonb NOT NULL DEFAULT '{}'::jsonb,
  html       text,
  created_at bigint NOT NULL,
  updated_at bigint NOT NULL
);

-- The server's own copy of memory, alongside Mem0 (server/memoryStore.js).
-- memory_inputs: everything handed to Mem0 to remember, word for word.
-- memories: Mem0's extracted facts per persona, mirrored every 6 h, with a
-- 512-number search vector (step 2 searches it).
CREATE TABLE IF NOT EXISTS memory_inputs (
  id      bigserial PRIMARY KEY,
  persona text   NOT NULL,
  text    text   NOT NULL,
  meta    jsonb,
  ts      bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS memory_inputs_persona_idx ON memory_inputs (persona, id DESC);
CREATE TABLE IF NOT EXISTS memories (
  id         bigserial PRIMARY KEY,
  persona    text   NOT NULL,
  mem0_id    text   UNIQUE,
  memory     text   NOT NULL,
  date       text,
  meta       jsonb,
  embedding  real[],
  created_at bigint NOT NULL,
  updated_at bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS memories_persona_idx ON memories (persona, id DESC);
-- Step 2: the server's own memory. origin 'mem0' = copied from Mem0, 'server' =
-- pulled out here. A replaced fact is kept (deleted, superseded_by), never removed.
ALTER TABLE memories ADD COLUMN IF NOT EXISTS origin text NOT NULL DEFAULT 'mem0';
ALTER TABLE memories ADD COLUMN IF NOT EXISTS deleted boolean NOT NULL DEFAULT false;
ALTER TABLE memories ADD COLUMN IF NOT EXISTS superseded_by bigint;
ALTER TABLE memories ADD COLUMN IF NOT EXISTS source_input bigint;
ALTER TABLE memory_inputs ADD COLUMN IF NOT EXISTS extracted_at bigint;
ALTER TABLE memory_inputs ADD COLUMN IF NOT EXISTS tries int;
CREATE INDEX IF NOT EXISTS memory_inputs_todo_idx ON memory_inputs (id) WHERE extracted_at IS NULL;
-- The thread is read in message-time order (old app chats are imported with their own times).
CREATE INDEX IF NOT EXISTS tg_messages_persona_ts_idx ON tg_messages (persona, ts DESC);

-- One run per scheduled slot (index.js `schedule`): a job claims '<name>|<spec>|<minute>'
-- before it runs, so two server processes, or one stalled process catching up, can't
-- run the same slot twice (2026-11-27: two quiz sets at once, repeated alerts).
CREATE TABLE IF NOT EXISTS cron_claims (
  key text PRIMARY KEY,
  at  bigint NOT NULL
);

-- Empire City's real-life feed (server/routes/game.js, server/tgUser.js).
-- His personal Telegram account session: full access to his account, so it lives here
-- and NEVER in sync_rows (nothing syncs it to the phone, logs it or puts it in a prompt).
CREATE TABLE IF NOT EXISTS tg_user_session (
  id         int    PRIMARY KEY DEFAULT 1,
  session    text   NOT NULL,
  phone_hint text,
  updated_at bigint NOT NULL
);
-- Messages that reached his personal Telegram account, for the game's notifications.
CREATE TABLE IF NOT EXISTS tg_user_msgs (
  id         bigserial PRIMARY KEY,
  msg_key    text   UNIQUE NOT NULL,      -- '<peerId>:<messageId>'
  peer_id    text   NOT NULL,
  chat_title text,
  sender     text,
  body       text   NOT NULL,
  is_group   boolean NOT NULL DEFAULT false,
  muted      boolean NOT NULL DEFAULT false,
  out        boolean NOT NULL DEFAULT false,
  ts         bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS tg_user_msgs_ts_idx ON tg_user_msgs (ts DESC);
-- Every notification his phone shows, forwarded by the app (modules/notify-forward).
CREATE TABLE IF NOT EXISTS phone_notifs (
  id      bigserial PRIMARY KEY,
  n_key   text   UNIQUE NOT NULL,
  app     text,
  title   text,
  body    text,
  ts      bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS phone_notifs_ts_idx ON phone_notifs (ts DESC);
-- Empire City's phone: the people he meets in the game (identity pinned on first text) and his texts with them
-- (server/cityTexts.js). Personas never come here; they keep their real turn.
CREATE TABLE IF NOT EXISTS city_npc_people (
  id         text PRIMARY KEY,
  data       jsonb  NOT NULL,
  created_at bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS city_npc_msgs (
  id      bigserial PRIMARY KEY,
  thread  text   NOT NULL,
  role    text   NOT NULL,
  content text   NOT NULL,
  ts      bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS city_npc_msgs_thread_idx ON city_npc_msgs (thread, ts DESC);

-- The Empire site's daily newsletter list (server/newsletter.js). token = the private unsubscribe link.
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  email TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'active',
  token TEXT NOT NULL UNIQUE,
  source TEXT,
  confirmed_at BIGINT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);
-- Anyone who signed up through the old footer form (kept in site_leads) comes along, once each; one who has left stays off.
INSERT INTO newsletter_subscribers (email, status, token, source, created_at, updated_at)
  SELECT DISTINCT ON (lower(trim(data->>'email'))) lower(trim(data->>'email')), 'active',
         replace(gen_random_uuid()::text, '-', '') || left(replace(gen_random_uuid()::text, '-', ''), 8), 'site_leads', updated_at, updated_at
    FROM sync_rows
   WHERE table_name = 'site_leads' AND deleted = false AND data->>'kind' = 'newsletter' AND COALESCE(data->>'site', '') = ''
     AND trim(data->>'email') ~* '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$'
ON CONFLICT (email) DO NOTHING;
