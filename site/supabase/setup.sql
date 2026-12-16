-- Members-only cancionero: Supabase setup.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

-- 1. Invite codes ------------------------------------------------------------
-- Kept in a private schema that the public API does not expose, so the site
-- (and anyone with the public anon key) can never read the codes.
create schema if not exists app_private;

create table if not exists app_private.invite_codes (
  code       text primary key,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

-- Replace with your own code(s). To rotate: insert a new code and set the
-- old one to active = false.
insert into app_private.invite_codes (code)
values ('CHANGE-ME-tuna-2026')
on conflict (code) do nothing;

-- 2. Reject sign-ups without a valid invite code -----------------------------
-- The site sends the code as user metadata (options.data.invite_code).
-- This trigger runs on the server before the account is created, so the
-- check cannot be skipped by calling the API directly.
create or replace function app_private.check_invite_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  supplied text := new.raw_user_meta_data ->> 'invite_code';
begin
  if supplied is null or not exists (
    select 1 from app_private.invite_codes
    where code = supplied and active
  ) then
    raise exception 'INVALID_INVITE_CODE';
  end if;

  -- Don't keep the code on the user record.
  new.raw_user_meta_data := new.raw_user_meta_data - 'invite_code';
  return new;
end;
$$;

drop trigger if exists check_invite_code on auth.users;
create trigger check_invite_code
  before insert on auth.users
  for each row execute function app_private.check_invite_code();

-- 3. Private storage bucket for the songbook PDFs ----------------------------
insert into storage.buckets (id, name, public)
values ('cancionero', 'cancionero', false)
on conflict (id) do update set public = false;

-- Logged-in members may list and download files in the bucket.
-- Nobody can upload or delete through the site; do that in the dashboard.
drop policy if exists "Members can read cancionero" on storage.objects;
create policy "Members can read cancionero"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'cancionero');
