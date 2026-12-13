-- AttendX advanced school operations migration
-- Run once in Supabase SQL Editor as project owner after the base schema + student photos migration.

create table if not exists public.attendance_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid references public.students(id) on delete set null,
  student_code text,
  event_type text not null check (event_type in ('scan_verified','scan_rejected','duplicate_scan','manual_checkin','absence_followup','early_departure')),
  details jsonb not null default '{}'::jsonb,
  device_id text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists attendance_events_school_created_idx on public.attendance_events(school_id, created_at desc);

create table if not exists public.absence_followups (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  attendance_date date not null,
  status text not null default 'not_contacted' check (status in ('not_contacted','family_contacted','excused','unresolved')),
  notes text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique(student_id, attendance_date)
);

create table if not exists public.class_groups (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  grade text not null,
  section text not null,
  created_at timestamptz not null default now(),
  unique(school_id, grade, section)
);

create table if not exists public.early_departures (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  departure_date date not null default current_date,
  departure_time time not null default localtime,
  reason text not null,
  collected_by text not null,
  authorized_by text not null,
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists early_departures_school_date_idx on public.early_departures(school_id, departure_date desc);

alter table public.attendance_events enable row level security;
alter table public.absence_followups enable row level security;
alter table public.class_groups enable row level security;
alter table public.early_departures enable row level security;

-- All active school staff may read the audit trail; staff can only append events for their school.
drop policy if exists "AttendX read own school attendance events" on public.attendance_events;
create policy "AttendX read own school attendance events" on public.attendance_events for select to authenticated
using (exists (select 1 from public.profiles p where p.id=auth.uid() and p.school_id=attendance_events.school_id and coalesce(p.status,'active')='active' and p.role in ('admin','director')));
drop policy if exists "AttendX append own school attendance events" on public.attendance_events;
create policy "AttendX append own school attendance events" on public.attendance_events for insert to authenticated
with check (exists (select 1 from public.profiles p where p.id=auth.uid() and p.school_id=attendance_events.school_id and coalesce(p.status,'active')='active' and p.role in ('admin','director','guard')));

-- Directors/admins manage absence follow-up records.
drop policy if exists "AttendX read absence followups" on public.absence_followups;
create policy "AttendX read absence followups" on public.absence_followups for select to authenticated
using (exists (select 1 from public.profiles p where p.id=auth.uid() and p.school_id=absence_followups.school_id and coalesce(p.status,'active')='active' and p.role in ('admin','director')));
drop policy if exists "AttendX manage absence followups" on public.absence_followups;
create policy "AttendX manage absence followups" on public.absence_followups for all to authenticated
using (exists (select 1 from public.profiles p where p.id=auth.uid() and p.school_id=absence_followups.school_id and coalesce(p.status,'active')='active' and p.role in ('admin','director')))
with check (exists (select 1 from public.profiles p where p.id=auth.uid() and p.school_id=absence_followups.school_id and coalesce(p.status,'active')='active' and p.role in ('admin','director')));

-- Admins manage class groups; directors can read them.
drop policy if exists "AttendX read class groups" on public.class_groups;
create policy "AttendX read class groups" on public.class_groups for select to authenticated
using (exists (select 1 from public.profiles p where p.id=auth.uid() and p.school_id=class_groups.school_id and coalesce(p.status,'active')='active' and p.role in ('admin','director')));
drop policy if exists "AttendX admins manage class groups" on public.class_groups;
create policy "AttendX admins manage class groups" on public.class_groups for all to authenticated
using (exists (select 1 from public.profiles p where p.id=auth.uid() and p.school_id=class_groups.school_id and coalesce(p.status,'active')='active' and p.role='admin'))
with check (exists (select 1 from public.profiles p where p.id=auth.uid() and p.school_id=class_groups.school_id and coalesce(p.status,'active')='active' and p.role='admin'));

-- Early departures are visible to admins/directors; only they may create or change them.
drop policy if exists "AttendX read early departures" on public.early_departures;
create policy "AttendX read early departures" on public.early_departures for select to authenticated
using (exists (select 1 from public.profiles p where p.id=auth.uid() and p.school_id=early_departures.school_id and coalesce(p.status,'active')='active' and p.role in ('admin','director')));
drop policy if exists "AttendX manage early departures" on public.early_departures;
create policy "AttendX manage early departures" on public.early_departures for all to authenticated
using (exists (select 1 from public.profiles p where p.id=auth.uid() and p.school_id=early_departures.school_id and coalesce(p.status,'active')='active' and p.role in ('admin','director')))
with check (exists (select 1 from public.profiles p where p.id=auth.uid() and p.school_id=early_departures.school_id and coalesce(p.status,'active')='active' and p.role in ('admin','director')));

-- Backfill known grade/section combinations so class management starts populated.
insert into public.class_groups(school_id, grade, section)
select distinct school_id, grade, section from public.students where coalesce(active,true)=true and coalesce(grade,'')<>'' and coalesce(section,'')<>''
on conflict (school_id, grade, section) do nothing;
