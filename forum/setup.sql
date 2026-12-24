-- The forum's part of the database. Run account/setup.sql first, then this, in Supabase's SQL editor. Running it again is safe.
-- To make someone a moderator, who can delete anything and block players:
--   update public.profiles set is_mod = true where name = 'TheirPlayerName';

alter table public.profiles add column if not exists is_mod boolean not null default false;
alter table public.profiles add column if not exists blocked_at timestamptz;

create table if not exists public.threads (
  id bigint generated always as identity primary key,
  game text not null,
  title text not null check (char_length(title) between 3 and 80),
  author uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  posts integer not null default 0
);
-- The forum's sections, as in GAMES in forum/index.html.
alter table public.threads drop constraint if exists threads_game;
alter table public.threads add constraint threads_game check (game in ('owl', 'line', 'pix', 'any'));
create table if not exists public.posts (
  id bigint generated always as identity primary key,
  thread_id bigint not null references public.threads on delete cascade,
  author uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists threads_last on public.threads (last_at desc);
create index if not exists threads_author on public.threads (author, created_at);
create index if not exists posts_thread on public.posts (thread_id, id);
create index if not exists posts_author on public.posts (author, created_at);

-- Nobody touches the tables directly. Everything goes through the functions below, which never give out a player's id.
alter table public.threads enable row level security;
alter table public.posts enable row level security;
revoke all on public.threads, public.posts from anon, authenticated;

-- Keeps each thread's count and time right. A thread goes when its last message does.
create or replace function public.count_posts() returns trigger language plpgsql security definer set search_path = '' as $$
declare t bigint := coalesce(new.thread_id, old.thread_id); n integer; latest timestamptz;
begin
  select count(*), max(created_at) into n, latest from public.posts where thread_id = t;
  if n = 0 then delete from public.threads where id = t;
  else update public.threads set posts = n, last_at = latest where id = t; end if;
  return null;
end $$;
drop trigger if exists count_posts on public.posts;
create trigger count_posts after insert or delete on public.posts for each row execute function public.count_posts();

create or replace function public.is_mod() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select is_mod from public.profiles where id = auth.uid()), false)
$$;

-- Stops blocked players and floods. Locking the profile makes messages sent at the same moment wait their turn.
create or replace function public.may_post() returns uuid language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = auth.uid() for update;
  if p.id is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p.blocked_at is not null then raise exception 'blocked'; end if;
  if not p.is_mod and (select count(*) from public.posts where author = p.id and created_at > now() - interval '1 minute') >= 5 then raise exception 'too_fast'; end if;
  return p.id;
end $$;

create or replace function public.forum_me() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('mod', is_mod, 'blocked', blocked_at is not null) from public.profiles where id = auth.uid()
$$;

create or replace function public.forum_threads(p_game text default null, p_before timestamptz default null)
returns table (id bigint, game text, title text, author text, posts integer, last_at timestamptz, last_by text) language sql stable security definer set search_path = '' as $$
  select t.id, t.game, t.title, a.name, t.posts, t.last_at,
    (select b.name from public.posts p join public.profiles b on b.id = p.author where p.thread_id = t.id order by p.id desc limit 1)
  from public.threads t left join public.profiles a on a.id = t.author
  where (p_game is null or t.game = p_game) and (p_before is null or t.last_at < p_before)
  order by t.last_at desc limit 30
$$;

-- A thread with its newest 50 messages, or the 50 before a given one. Null if the thread is gone.
create or replace function public.forum_read(p_thread bigint, p_before bigint default null) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', t.id, 'game', t.game, 'title', t.title, 'posts', coalesce((
    select jsonb_agg(jsonb_build_object('id', x.id, 'author', x.name, 'mod', x.is_mod, 'mine', x.author is not distinct from auth.uid(), 'body', x.body, 'at', x.created_at) order by x.id)
    from (select p.*, a.name, a.is_mod from public.posts p join public.profiles a on a.id = p.author
          where p.thread_id = t.id and (p_before is null or p.id < p_before) order by p.id desc limit 50) x), '[]'),
    'first', (select min(p.id) from public.posts p where p.thread_id = t.id))
  from public.threads t where t.id = p_thread
$$;

create or replace function public.forum_start(p_game text, p_title text, p_body text) returns bigint language plpgsql security definer set search_path = '' as $$
declare me uuid := public.may_post(); t bigint;
begin
  if not public.is_mod() and (select count(*) from public.threads where author = me and created_at > now() - interval '1 hour') >= 5 then raise exception 'too_many_threads'; end if;
  insert into public.threads (game, title, author) values (p_game, btrim(p_title, E' \t\r\n'), me) returning id into t;
  insert into public.posts (thread_id, author, body) values (t, me, btrim(p_body, E' \t\r\n'));
  return t;
end $$;

create or replace function public.forum_reply(p_thread bigint, p_body text) returns bigint language plpgsql security definer set search_path = '' as $$
declare me uuid := public.may_post(); r bigint;
begin
  perform 1 from public.threads where id = p_thread for update;
  if not found then raise exception 'gone'; end if;
  insert into public.posts (thread_id, author, body) values (p_thread, me, btrim(p_body, E' \t\r\n')) returning id into r;
  return r;
end $$;

-- Players can delete their own messages, moderators anyone's.
create or replace function public.forum_delete_post(p_post bigint) returns void language sql security definer set search_path = '' as $$
  delete from public.posts where id = p_post and (author = auth.uid() or public.is_mod())
$$;
create or replace function public.forum_delete_thread(p_thread bigint) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_mod() then raise exception 'not a moderator' using errcode = '42501'; end if;
  delete from public.threads where id = p_thread;
end $$;

-- A blocked player can still sign in, play and read, but not write. p_wipe also deletes everything they wrote.
create or replace function public.forum_block(p_name text, p_wipe boolean default false) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid;
begin
  if not public.is_mod() then raise exception 'not a moderator' using errcode = '42501'; end if;
  update public.profiles set blocked_at = now() where lower(name) = lower(p_name) and not is_mod returning id into who;
  if p_wipe and who is not null then delete from public.posts where author = who; end if;
end $$;
create or replace function public.forum_unblock(p_name text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_mod() then raise exception 'not a moderator' using errcode = '42501'; end if;
  update public.profiles set blocked_at = null where lower(name) = lower(p_name);
end $$;
create or replace function public.forum_blocked() returns table (name text, blocked_at timestamptz) language sql stable security definer set search_path = '' as $$
  select name, blocked_at from public.profiles where blocked_at is not null and public.is_mod() order by blocked_at desc
$$;

-- Who may call what: anyone can read, signed-in players can write, and each moderator function checks for itself.
revoke all on function public.count_posts(), public.is_mod(), public.may_post(), public.forum_me(), public.forum_threads(text, timestamptz), public.forum_read(bigint, bigint),
  public.forum_start(text, text, text), public.forum_reply(bigint, text), public.forum_delete_post(bigint), public.forum_delete_thread(bigint),
  public.forum_block(text, boolean), public.forum_unblock(text), public.forum_blocked() from public, anon, authenticated;
grant execute on function public.forum_threads(text, timestamptz), public.forum_read(bigint, bigint) to anon, authenticated;
grant execute on function public.forum_me(), public.forum_start(text, text, text), public.forum_reply(bigint, text), public.forum_delete_post(bigint), public.forum_delete_thread(bigint),
  public.forum_block(text, boolean), public.forum_unblock(text), public.forum_blocked() to authenticated;
