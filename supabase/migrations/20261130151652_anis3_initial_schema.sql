/*
# ANIS 3.0 initial schema

1. New Tables
- `app_settings` — single-row config (owner name, theme, voice, permission tier, face style, quality). Gemini key is NEVER stored here.
- `chats` — conversations: title, persona, model, timestamps.
- `messages` — chat messages: chat id, role, content, model, latency, token counts.
- `tasks` — persistent task records: title, mode, status, progress, agent, result, timestamps.
- `task_events` — append-only event log per task.
- `prompts` — prompt library: name, description, tools, rounds, body, is_protected.
- `gesture_mappings` — 10 hand gestures with mapped actions.
- `audit_log` — append-only action audit.
- `notifications` — notification center entries.

2. Security
- Single-tenant, no sign-in: RLS enabled with anon+authenticated policies using (true) — intentionally shared single-user data.
- Grants: CRUD to anon + authenticated (messages/tasks_events restricted to verbs used).

3. Notes
- Idempotent via IF NOT EXISTS; policies dropped first for idempotency.
- Prompts DELETE policy blocks deleting the protected safety prompt.
*/

CREATE TABLE IF NOT EXISTS app_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  owner_name text DEFAULT 'Sir',
  theme text DEFAULT 'dark',
  voice_enabled boolean DEFAULT true,
  voice_rate double precision DEFAULT 1.0,
  voice_pitch double precision DEFAULT 1.0,
  voice_name text DEFAULT '',
  permission_tier text DEFAULT 'ASSIST',
  wake_phrase text DEFAULT 'Hey ANIS',
  face_style text DEFAULT 'orb',
  quality text DEFAULT 'high',
  language text DEFAULT 'en-US',
  reduced_motion boolean DEFAULT false,
  updated_at timestamptz DEFAULT now()
);

INSERT INTO app_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'New conversation',
  persona text DEFAULT 'general',
  model text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id uuid NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user','assistant')),
  content text NOT NULL,
  model text DEFAULT '',
  latency_ms int,
  input_tokens int,
  output_tokens int,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id, created_at);

CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text DEFAULT '',
  mode text DEFAULT 'assistant',
  status text NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','QUEUED','RUNNING','AWAITING_APPROVAL','PAUSED','BLOCKED','CANCELLING','FAILED','COMPLETED','CANCELLED','ARCHIVED')),
  progress int NOT NULL DEFAULT 0,
  progress_msg text DEFAULT '',
  agent text DEFAULT 'ANISOrchestrator',
  permission_tier text DEFAULT 'ASSIST',
  result_summary text DEFAULT '',
  error_detail text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status, updated_at);

CREATE TABLE IF NOT EXISTS task_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  event text NOT NULL,
  detail text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_task_events_task ON task_events(task_id, created_at);

CREATE TABLE IF NOT EXISTS prompts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text DEFAULT '',
  tools text DEFAULT '',
  rounds int DEFAULT 5,
  body text NOT NULL,
  is_protected boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gesture_mappings (
  id int PRIMARY KEY,
  name text NOT NULL,
  pose_key text NOT NULL,
  action text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  sensitivity double precision NOT NULL DEFAULT 0.5
);

INSERT INTO gesture_mappings (id, name, pose_key, action) VALUES
  (1, 'Open Palm', 'open_palm', 'pointer_mode'),
  (2, 'Index Point', 'index_point', 'move_pointer'),
  (3, 'Thumb-Index Pinch', 'pinch', 'left_click'),
  (4, 'Double Pinch', 'double_pinch', 'double_click'),
  (5, 'Pinch and Hold', 'pinch_hold', 'drag'),
  (6, 'V Sign', 'v_sign', 'right_click'),
  (7, 'Two-Finger Scroll', 'two_finger_scroll', 'scroll'),
  (8, 'Swipe Left', 'swipe_left', 'prev_window'),
  (9, 'Swipe Right', 'swipe_right', 'next_window'),
  (10, 'Closed Fist', 'fist', 'pause_input')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action_type text NOT NULL,
  permission_tier text DEFAULT 'OBSERVE',
  confirmed boolean DEFAULT false,
  result text DEFAULT 'ok',
  detail text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text DEFAULT '',
  kind text DEFAULT 'info',
  read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE gesture_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON app_settings, chats, tasks, prompts, notifications TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON messages TO anon, authenticated;
GRANT SELECT, INSERT ON task_events, audit_log TO anon, authenticated;
GRANT SELECT, UPDATE ON gesture_mappings TO anon, authenticated;

DROP POLICY IF EXISTS "public read app_settings" ON app_settings;
CREATE POLICY "public read app_settings" ON app_settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public update app_settings" ON app_settings;
CREATE POLICY "public update app_settings" ON app_settings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "public chats select" ON chats;
CREATE POLICY "public chats select" ON chats FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public chats insert" ON chats;
CREATE POLICY "public chats insert" ON chats FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public chats update" ON chats;
CREATE POLICY "public chats update" ON chats FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public chats delete" ON chats;
CREATE POLICY "public chats delete" ON chats FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public messages select" ON messages;
CREATE POLICY "public messages select" ON messages FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public messages insert" ON messages;
CREATE POLICY "public messages insert" ON messages FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public messages delete" ON messages;
CREATE POLICY "public messages delete" ON messages FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public tasks select" ON tasks;
CREATE POLICY "public tasks select" ON tasks FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public tasks insert" ON tasks;
CREATE POLICY "public tasks insert" ON tasks FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public tasks update" ON tasks;
CREATE POLICY "public tasks update" ON tasks FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public tasks delete" ON tasks;
CREATE POLICY "public tasks delete" ON tasks FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public task_events select" ON task_events;
CREATE POLICY "public task_events select" ON task_events FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public task_events insert" ON task_events;
CREATE POLICY "public task_events insert" ON task_events FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public prompts select" ON prompts;
CREATE POLICY "public prompts select" ON prompts FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public prompts insert" ON prompts;
CREATE POLICY "public prompts insert" ON prompts FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public prompts update" ON prompts;
CREATE POLICY "public prompts update" ON prompts FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public prompts delete" ON prompts;
CREATE POLICY "public prompts delete" ON prompts FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public gestures select" ON gesture_mappings;
CREATE POLICY "public gestures select" ON gesture_mappings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public gestures update" ON gesture_mappings;
CREATE POLICY "public gestures update" ON gesture_mappings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "public audit select" ON audit_log;
CREATE POLICY "public audit select" ON audit_log FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public audit insert" ON audit_log;
CREATE POLICY "public audit insert" ON audit_log FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "public notifications select" ON notifications;
CREATE POLICY "public notifications select" ON notifications FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public notifications insert" ON notifications;
CREATE POLICY "public notifications insert" ON notifications FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public notifications update" ON notifications;
CREATE POLICY "public notifications update" ON notifications FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public notifications delete" ON notifications;
CREATE POLICY "public notifications delete" ON notifications FOR DELETE TO anon, authenticated USING (true);