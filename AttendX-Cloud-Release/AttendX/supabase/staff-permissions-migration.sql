-- AttendX staff status + individual page permissions.
-- Run once in Supabase SQL Editor after the earlier staff-management migration.
alter table public.profiles
  add column if not exists status text not null default 'active',
  add column if not exists permissions jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname='profiles_status_check' and conrelid='public.profiles'::regclass) then
    alter table public.profiles add constraint profiles_status_check check (status in ('active','inactive'));
  end if;
end $$;

create or replace function public.attendx_school_id() returns uuid
language sql stable security definer set search_path=public as $$
  select school_id from public.profiles where id=auth.uid() and status='active'
$$;
create or replace function public.attendx_role() returns text
language sql stable security definer set search_path=public as $$
  select role from public.profiles where id=auth.uid() and status='active'
$$;
create or replace function public.attendx_has_permission(p_permission text) returns boolean
language sql stable security definer set search_path=public as $$
  select coalesce(case
    when p.role='admin' then true
    when jsonb_typeof(p.permissions->p_permission)='boolean' then (p.permissions->>p_permission)::boolean
    else case p.role
      when 'director' then p_permission in ('dashboard','students','records','reports')
      when 'guard' then p_permission in ('scanner','records')
      else false end
    end,false)
  from public.profiles p where p.id=auth.uid() and p.status='active'
$$;

drop policy if exists students_read_school on public.students;
create policy students_read_school on public.students for select to authenticated
using (school_id=public.attendx_school_id() and (public.attendx_has_permission('students') or public.attendx_has_permission('scanner') or public.attendx_has_permission('records') or public.attendx_has_permission('reports') or public.attendx_has_permission('dashboard')));

drop policy if exists guardians_read_admin_director on public.student_guardians;
create policy guardians_read_admin_director on public.student_guardians for select to authenticated
using (school_id=public.attendx_school_id() and public.attendx_has_permission('reports'));

drop policy if exists attendance_read_school on public.attendance;
create policy attendance_read_school on public.attendance for select to authenticated
using (school_id=public.attendx_school_id() and (public.attendx_has_permission('records') or public.attendx_has_permission('reports') or (public.attendx_has_permission('scanner') and created_by=auth.uid())));

drop policy if exists attendance_guard_insert on public.attendance;
create policy attendance_guard_insert on public.attendance for insert to authenticated
with check (school_id=public.attendx_school_id() and created_by=auth.uid()
  and public.attendx_has_permission('scanner')
  and exists(select 1 from public.students s where s.id=student_id and s.school_id=public.attendx_school_id() and s.active)
  and exists(select 1 from public.devices d where d.id=device_id and d.user_id=auth.uid() and d.school_id=public.attendx_school_id()));

drop policy if exists attendance_admin_update on public.attendance;
create policy attendance_admin_update on public.attendance for update to authenticated
using (school_id=public.attendx_school_id() and public.attendx_role() in ('admin','director') and (public.attendx_role()='admin' or public.attendx_has_permission('reports')))
with check (school_id=public.attendx_school_id() and public.attendx_role() in ('admin','director') and (public.attendx_role()='admin' or public.attendx_has_permission('reports')));

drop policy if exists days_read_school on public.attendance_days;
create policy days_read_school on public.attendance_days for select to authenticated
using (school_id=public.attendx_school_id() and public.attendx_has_permission('reports'));

drop policy if exists devices_read_school on public.devices;
create policy devices_read_school on public.devices for select to authenticated
using (school_id=public.attendx_school_id() and (public.attendx_role()='admin' or public.attendx_has_permission('reports')));

grant execute on function public.attendx_has_permission(text) to authenticated;


-- Apply the reports permission to the day-closing RPC as well.
create or replace function public.close_attendance_day(p_date date default current_date) returns void
language plpgsql security definer set search_path=public as $$
begin
  if public.attendx_role() not in ('admin','director') or not public.attendx_has_permission('reports') then
    raise exception 'Only a director or administrator with report permission can close attendance';
  end if;
  insert into public.attendance_days(school_id,attendance_date,closed,closed_by,closed_at)
  values(public.attendx_school_id(),p_date,true,auth.uid(),now())
  on conflict(school_id,attendance_date) do update set closed=true,closed_by=auth.uid(),closed_at=now();
end; $$;
