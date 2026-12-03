-- AttendX database schema. Run in Supabase SQL Editor as project owner.
create extension if not exists pgcrypto;
create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  director_email text,
  timezone text not null default 'Africa/Addis_Ababa',
  created_at timestamptz not null default now()
);
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete restrict,
  full_name text not null,
  role text not null check (role in ('admin','director','guard')),
  created_at timestamptz not null default now()
);
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete restrict,
  student_code text not null,
  full_name text not null,
  grade text not null,
  section text not null,
  qr_token uuid not null default gen_random_uuid(),
  active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique(school_id, student_code),
  unique(qr_token)
);
create table if not exists public.student_guardians (
  student_id uuid primary key references public.students(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  guardian_name text,
  guardian_phone text,
  updated_at timestamptz not null default now()
);
create table if not exists public.devices (
  id text primary key,
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  label text,
  last_seen_at timestamptz not null default now(),
  last_sync_at timestamptz
);
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete restrict,
  attendance_date date not null,
  check_in_time time not null default localtime,
  status text not null default 'Present' check (status in ('Present','Late')),
  method text not null default 'QR',
  device_id text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique(school_id, student_id, attendance_date)
);
create table if not exists public.attendance_days (
  school_id uuid not null references public.schools(id) on delete cascade,
  attendance_date date not null,
  closed boolean not null default false,
  closed_by uuid references auth.users(id),
  closed_at timestamptz,
  primary key(school_id, attendance_date)
);

create or replace function public.attendx_school_id() returns uuid
language sql stable security definer set search_path=public as $$
  select school_id from public.profiles where id=auth.uid()
$$;
create or replace function public.attendx_role() returns text
language sql stable security definer set search_path=public as $$
  select role from public.profiles where id=auth.uid()
$$;
create or replace function public.close_attendance_day(p_date date default current_date) returns void
language plpgsql security definer set search_path=public as $$
begin
  if public.attendx_role() not in ('admin','director') then raise exception 'Only a director or administrator can close attendance'; end if;
  insert into public.attendance_days(school_id,attendance_date,closed,closed_by,closed_at)
  values(public.attendx_school_id(),p_date,true,auth.uid(),now())
  on conflict(school_id,attendance_date) do update set closed=true,closed_by=auth.uid(),closed_at=now();
end; $$;

alter table public.schools enable row level security;
alter table public.profiles enable row level security;
alter table public.students enable row level security;
alter table public.student_guardians enable row level security;
alter table public.devices enable row level security;
alter table public.attendance enable row level security;
alter table public.attendance_days enable row level security;

drop policy if exists school_read_member on public.schools;
create policy school_read_member on public.schools for select to authenticated using(id=public.attendx_school_id());
drop policy if exists profile_read_self_or_admin on public.profiles;
create policy profile_read_self_or_admin on public.profiles for select to authenticated using(id=auth.uid() or (school_id=public.attendx_school_id() and public.attendx_role()='admin'));
drop policy if exists profile_admin_manage on public.profiles;
create policy profile_admin_manage on public.profiles for all to authenticated using(school_id=public.attendx_school_id() and public.attendx_role()='admin') with check(school_id=public.attendx_school_id() and public.attendx_role()='admin');
drop policy if exists students_read_school on public.students;
create policy students_read_school on public.students for select to authenticated using(school_id=public.attendx_school_id());
drop policy if exists students_admin_write on public.students;
create policy students_admin_write on public.students for all to authenticated using(school_id=public.attendx_school_id() and public.attendx_role()='admin') with check(school_id=public.attendx_school_id() and public.attendx_role()='admin');
drop policy if exists guardians_read_admin_director on public.student_guardians;
create policy guardians_read_admin_director on public.student_guardians for select to authenticated using(school_id=public.attendx_school_id() and public.attendx_role() in ('admin','director'));
drop policy if exists guardians_admin_write on public.student_guardians;
create policy guardians_admin_write on public.student_guardians for all to authenticated using(school_id=public.attendx_school_id() and public.attendx_role()='admin') with check(school_id=public.attendx_school_id() and public.attendx_role()='admin');
drop policy if exists attendance_read_school on public.attendance;
create policy attendance_read_school on public.attendance for select to authenticated using(school_id=public.attendx_school_id());
drop policy if exists attendance_guard_insert on public.attendance;
create policy attendance_guard_insert on public.attendance for insert to authenticated with check(school_id=public.attendx_school_id() and created_by=auth.uid() and public.attendx_role() in ('admin','guard') and exists(select 1 from public.students s where s.id=student_id and s.school_id=public.attendx_school_id() and s.active) and exists(select 1 from public.devices d where d.id=device_id and d.user_id=auth.uid() and d.school_id=public.attendx_school_id()));
drop policy if exists attendance_admin_update on public.attendance;
create policy attendance_admin_update on public.attendance for update to authenticated using(school_id=public.attendx_school_id() and public.attendx_role() in ('admin','director')) with check(school_id=public.attendx_school_id() and public.attendx_role() in ('admin','director'));
drop policy if exists devices_read_school on public.devices;
create policy devices_read_school on public.devices for select to authenticated using(school_id=public.attendx_school_id());
drop policy if exists devices_manage_self on public.devices;
create policy devices_manage_self on public.devices for all to authenticated using(user_id=auth.uid() and school_id=public.attendx_school_id()) with check(user_id=auth.uid() and school_id=public.attendx_school_id());
drop policy if exists days_read_school on public.attendance_days;
create policy days_read_school on public.attendance_days for select to authenticated using(school_id=public.attendx_school_id());
grant execute on function public.close_attendance_day(date) to authenticated;
grant usage on schema public to authenticated;
grant select on public.schools,public.profiles,public.students,public.student_guardians,public.devices,public.attendance,public.attendance_days to authenticated;
grant insert,update on public.students,public.student_guardians,public.devices,public.attendance to authenticated;
grant insert,update on public.profiles to authenticated;
