-- AttendX student-photo verification
-- Run this once in Supabase SQL Editor while signed in as the project owner.
-- Creates a PRIVATE bucket. Student photos are never publicly readable.

alter table public.students
  add column if not exists photo_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'student-photos',
  'student-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- A guard/director/admin may read photos only from their own school.
drop policy if exists "AttendX staff read own school student photos" on storage.objects;
create policy "AttendX staff read own school student photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'student-photos'
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.school_id::text = (storage.foldername(name))[1]
      and coalesce(p.status, 'active') = 'active'
      and p.role in ('admin', 'director', 'guard')
  )
);

-- Only active school administrators may upload, replace, or remove photos.
drop policy if exists "AttendX admins upload own school student photos" on storage.objects;
create policy "AttendX admins upload own school student photos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'student-photos'
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.school_id::text = (storage.foldername(name))[1]
      and coalesce(p.status, 'active') = 'active'
      and p.role = 'admin'
  )
);

drop policy if exists "AttendX admins update own school student photos" on storage.objects;
create policy "AttendX admins update own school student photos"
on storage.objects for update to authenticated
using (
  bucket_id = 'student-photos'
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.school_id::text = (storage.foldername(name))[1]
      and coalesce(p.status, 'active') = 'active'
      and p.role = 'admin'
  )
)
with check (
  bucket_id = 'student-photos'
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.school_id::text = (storage.foldername(name))[1]
      and coalesce(p.status, 'active') = 'active'
      and p.role = 'admin'
  )
);

drop policy if exists "AttendX admins delete own school student photos" on storage.objects;
create policy "AttendX admins delete own school student photos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'student-photos'
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.school_id::text = (storage.foldername(name))[1]
      and coalesce(p.status, 'active') = 'active'
      and p.role = 'admin'
  )
);

-- Allow administrators to update the photo_path on student records.
-- This policy does not grant guards or directors permission to edit students.
drop policy if exists "AttendX admins update students for photo management" on public.students;
create policy "AttendX admins update students for photo management"
on public.students for update to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.school_id = students.school_id
      and coalesce(p.status, 'active') = 'active'
      and p.role = 'admin'
  )
)
with check (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.school_id = students.school_id
      and coalesce(p.status, 'active') = 'active'
      and p.role = 'admin'
  )
);
