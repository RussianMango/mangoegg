-- Everything the MangoEgg accounts need in Supabase. Run it once in the SQL editor; running it again is safe.
-- Supabase itself keeps the emails and passwords (hashed). These tables hold the player names and the saved games.

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (name ~ '^[A-Za-z0-9_]{3,20}$'),
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_name on public.profiles (lower(name));   -- Mango and mango are the same name

create table if not exists public.saves (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  slot text not null,
  data jsonb not null,
  rev integer not null default 1,
  saved_at timestamptz not null default now(),
  primary key (user_id, slot)
);
-- The save slots that exist, as in GROUPS in account.js. Add a new game's here and run the file again.
alter table public.saves drop constraint if exists saves_slot;
alter table public.saves add constraint saves_slot check (slot in ('owl-1', 'owl-2', 'owl-3', 'line'));
alter table public.saves drop constraint if exists saves_size;
alter table public.saves add constraint saves_size check (octet_length(data::text) < 3000000);

-- Players can only read their own rows, and change them only through the functions below.
alter table public.profiles enable row level security;
alter table public.saves enable row level security;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "own saves" on public.saves;
create policy "own saves" on public.saves for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.profiles, public.saves from anon, authenticated;
grant select on public.profiles, public.saves to authenticated;

-- A new account gets its profile straight away. A bad or taken name stops the sign-up.
create or replace function public.new_player() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name) values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''));
  return new;
end $$;
revoke all on function public.new_player() from public, anon, authenticated;
drop trigger if exists new_player on auth.users;
create trigger new_player after insert on auth.users for each row execute function public.new_player();

create or replace function public.name_free(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles where lower(name) = lower(p_name))
$$;
revoke all on function public.name_free(text) from public;
grant execute on function public.name_free(text) to anon, authenticated;

-- Stores a save if the player's device had seen the latest one (p_rev, 0 for none). Returns the new number, or null if another device saved since.
create or replace function public.save_progress(p_slot text, p_data jsonb, p_rev integer) returns integer language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); r integer;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_rev = 0 then
    insert into public.saves (user_id, slot, data) values (me, p_slot, p_data) on conflict do nothing returning rev into r;
  else
    update public.saves set data = p_data, rev = rev + 1, saved_at = now() where user_id = me and slot = p_slot and rev = p_rev returning rev into r;
  end if;
  return r;
end $$;
revoke all on function public.save_progress(text, jsonb, integer) from public, anon;
grant execute on function public.save_progress(text, jsonb, integer) to authenticated;

-- Deletes the caller's own account, with its profile and saves.
create or replace function public.delete_account() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid()
$$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
