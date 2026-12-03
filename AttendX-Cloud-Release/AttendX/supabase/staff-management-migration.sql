-- Run once in Supabase SQL Editor before deploying create-staff-user.
-- Stores staff email addresses for the administrator's staff directory.
alter table public.profiles add column if not exists email text;
-- Populate the first administrator's email manually (replace the address).
-- update public.profiles set email = 'admin@your-school.org' where role = 'admin';
