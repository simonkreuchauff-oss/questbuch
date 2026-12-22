-- =====================================================================
--  Questbuch – Erinnerungen (Push), Teil 1: Tabellen
--  Im Supabase-Dashboard: SQL Editor → New query → alles einfügen → Run
--  Lässt sich gefahrlos mehrmals ausführen.
-- =====================================================================

-- Welche Geräte Erinnerungen bekommen (ein Eintrag pro Gerät und Browser)
create table if not exists public.push_subs (
  endpoint   text primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.push_subs enable row level security;

drop policy if exists "eigene Geräte lesen"    on public.push_subs;
drop policy if exists "eigene Geräte anlegen"  on public.push_subs;
drop policy if exists "eigene Geräte ändern"   on public.push_subs;
drop policy if exists "eigene Geräte löschen"  on public.push_subs;

create policy "eigene Geräte lesen" on public.push_subs
  for select to authenticated using (auth.uid() = user_id);
create policy "eigene Geräte anlegen" on public.push_subs
  for insert to authenticated with check (auth.uid() = user_id);
create policy "eigene Geräte ändern" on public.push_subs
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "eigene Geräte löschen" on public.push_subs
  for delete to authenticated using (auth.uid() = user_id);

grant select, insert, update, delete on public.push_subs to authenticated;

-- Was schon gesendet wurde, damit nichts doppelt kommt.
-- Ohne Regeln: nur die Funktion „erinnerungen“ (service_role) kommt daran.
create table if not exists public.push_sent (
  user_id uuid not null references auth.users (id) on delete cascade,
  key     text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.push_sent enable row level security;
revoke all on public.push_sent from anon, authenticated;
