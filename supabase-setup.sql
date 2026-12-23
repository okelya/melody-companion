-- MELODY COMPANION - SUPABASE SETUP
-- Run this entire file once in Supabase -> SQL Editor -> New query -> Run.

-- 1) One cloud state row per authenticated user.
create table if not exists public.melody_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.melody_state enable row level security;

revoke all on table public.melody_state from anon, authenticated;
grant select, insert, update, delete on table public.melody_state to authenticated;

drop policy if exists "melody_state_select_own" on public.melody_state;
create policy "melody_state_select_own"
on public.melody_state for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "melody_state_insert_own" on public.melody_state;
create policy "melody_state_insert_own"
on public.melody_state for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "melody_state_update_own" on public.melody_state;
create policy "melody_state_update_own"
on public.melody_state for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "melody_state_delete_own" on public.melody_state;
create policy "melody_state_delete_own"
on public.melody_state for delete
to authenticated
using ((select auth.uid()) = user_id);

-- 2) Metadata for voice notes.
create table if not exists public.melody_voice_notes (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  storage_path text not null unique,
  mime_type text,
  size_bytes bigint,
  created_at timestamptz not null default now()
);

create index if not exists melody_voice_notes_user_id_idx on public.melody_voice_notes(user_id);

alter table public.melody_voice_notes enable row level security;

revoke all on table public.melody_voice_notes from anon, authenticated;
grant select, insert, update, delete on table public.melody_voice_notes to authenticated;

drop policy if exists "melody_voice_select_own" on public.melody_voice_notes;
create policy "melody_voice_select_own"
on public.melody_voice_notes for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "melody_voice_insert_own" on public.melody_voice_notes;
create policy "melody_voice_insert_own"
on public.melody_voice_notes for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "melody_voice_update_own" on public.melody_voice_notes;
create policy "melody_voice_update_own"
on public.melody_voice_notes for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "melody_voice_delete_own" on public.melody_voice_notes;
create policy "melody_voice_delete_own"
on public.melody_voice_notes for delete
to authenticated
using ((select auth.uid()) = user_id);

-- 3) Private Storage bucket for audio recordings (50 MB per file).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'melody-voice-notes',
  'melody-voice-notes',
  false,
  52428800,
  array['audio/webm','audio/mp4','audio/mpeg','audio/ogg','audio/wav','audio/x-m4a']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage object path format used by the app: <auth.uid()>/<note-id>.<ext>
drop policy if exists "melody_storage_select_own" on storage.objects;
create policy "melody_storage_select_own"
on storage.objects for select
to authenticated
using (
  bucket_id = 'melody-voice-notes'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

drop policy if exists "melody_storage_insert_own" on storage.objects;
create policy "melody_storage_insert_own"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'melody-voice-notes'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

drop policy if exists "melody_storage_update_own" on storage.objects;
create policy "melody_storage_update_own"
on storage.objects for update
to authenticated
using (
  bucket_id = 'melody-voice-notes'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
)
with check (
  bucket_id = 'melody-voice-notes'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

drop policy if exists "melody_storage_delete_own" on storage.objects;
create policy "melody_storage_delete_own"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'melody-voice-notes'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);
