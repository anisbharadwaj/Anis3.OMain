-- Cloud-backed workspace memory so chats, tasks, notes and settings survive
-- browser clears and new devices.
create table if not exists public.workspace_state (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.workspace_state enable row level security;

create policy "public read workspace_state" on public.workspace_state
  for select to anon, authenticated using (true);
create policy "public insert workspace_state" on public.workspace_state
  for insert to anon, authenticated with check (true);
create policy "public update workspace_state" on public.workspace_state
  for update to anon, authenticated using (true) with check (true);
create policy "public delete workspace_state" on public.workspace_state
  for delete to anon, authenticated using (true);

grant select, insert, update, delete on public.workspace_state to anon, authenticated;
