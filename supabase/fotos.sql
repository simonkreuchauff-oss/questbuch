-- =====================================================================
--  Questbuch – Fotos zu Quests: privater Speicher
--  Im Supabase-Dashboard: SQL Editor → New query → alles einfügen → Run
--  Lässt sich gefahrlos mehrmals ausführen.
-- =====================================================================

-- Privater Bucket: nur JPEG, höchstens 3 MB pro Bild
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('quest-fotos', 'quest-fotos', false, 3145728, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Jedes Konto kommt nur an den Ordner mit seiner eigenen Konto-ID
drop policy if exists "eigene Fotos ansehen"   on storage.objects;
drop policy if exists "eigene Fotos hochladen" on storage.objects;
drop policy if exists "eigene Fotos löschen"   on storage.objects;

create policy "eigene Fotos ansehen" on storage.objects
  for select to authenticated using (bucket_id = 'quest-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "eigene Fotos hochladen" on storage.objects
  for insert to authenticated with check (bucket_id = 'quest-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "eigene Fotos löschen" on storage.objects
  for delete to authenticated using (bucket_id = 'quest-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
