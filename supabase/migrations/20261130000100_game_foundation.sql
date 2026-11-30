-- Draft foundation: review and test in a development Supabase project before deploying.
begin;

-- One private cloud snapshot per authenticated account. A snapshot is NOT proof of score.
create table public.game_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and payload ? 'state'
    and jsonb_typeof(payload->'state') in ('object', 'null')
    and payload ? 'graveyard'
    and jsonb_typeof(payload->'graveyard') = 'array'
    and octet_length(payload::text) <= 2097152
  ),
  updated_at timestamptz not null default now()
);
alter table public.game_saves enable row level security;
revoke all on public.game_saves from public, anon, authenticated;
grant select on public.game_saves to authenticated;
grant select, insert, update, delete on public.game_saves to service_role;
create policy game_saves_read_own on public.game_saves
  for select to authenticated using ((select auth.uid()) = user_id);

-- Optimistic locking: 0 means no existing cloud save. Never silently overwrite
-- a newer snapshot from another tab/device. Retry only after conflict resolution.
create function public.save_game_snapshot(p_payload jsonb, p_expected_revision bigint)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_revision bigint;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_expected_revision is null or p_expected_revision < 0 then
    raise exception 'Invalid revision' using errcode = '22023';
  end if;
  if p_expected_revision = 0 then
    insert into public.game_saves (user_id, payload)
    values (v_user, p_payload)
    on conflict (user_id) do nothing
    returning revision into v_revision;
  else
    update public.game_saves
      set payload = p_payload, revision = revision + 1, updated_at = now()
      where user_id = v_user and revision = p_expected_revision
      returning revision into v_revision;
  end if;
  if v_revision is null then
    raise exception 'Cloud save revision conflict' using errcode = '40001';
  end if;
  return v_revision;
end;
$$;
revoke all on function public.save_game_snapshot(jsonb, bigint) from public, anon, authenticated;
grant execute on function public.save_game_snapshot(jsonb, bigint) to authenticated;

-- This table is a publication boundary, not a verifier. Only trusted backend
-- code may insert records after validating a complete run. No browser writes.
create table public.verified_fallen_heroes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  life_id text not null check (char_length(life_id) between 1 and 128),
  hero_name text not null check (char_length(hero_name) between 1 and 80),
  hero_class text not null check (char_length(hero_class) between 1 and 80),
  score bigint not null check (score >= 0),
  level integer not null check (level >= 1),
  days integer not null check (days >= 1),
  kills bigint not null default 0 check (kills >= 0),
  fallen_at timestamptz not null default now(),
  game_version text not null,
  unique (owner_id, life_id)
);
alter table public.verified_fallen_heroes enable row level security;
revoke all on public.verified_fallen_heroes from public, anon, authenticated;
grant select (id, hero_name, hero_class, score, level, days, kills, fallen_at, game_version)
  on public.verified_fallen_heroes to anon, authenticated;
grant select, insert, update, delete on public.verified_fallen_heroes to service_role;
create policy verified_heroes_public_read on public.verified_fallen_heroes
  for select to anon, authenticated using (true);
create index verified_fallen_heroes_rank_idx on public.verified_fallen_heroes
  (score desc, level desc, days desc, fallen_at asc, id asc);

commit;
