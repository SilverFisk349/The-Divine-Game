-- Email-backed accounts: no public username-to-email directory.
create table game_private.account_names (
 user_id uuid primary key references auth.users(id) on delete cascade,
 account_name text not null unique check(game_private.valid_account_name(account_name))
);
alter table game_private.account_names enable row level security;
revoke all on game_private.account_names from public,anon,authenticated;
grant select on game_private.account_names to service_role;

create table public.game_email_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 subscribed boolean not null default false,
 consent_changed_at timestamptz not null default now(),
 consent_version text not null default 'game-news-v1'
);
alter table public.game_email_preferences enable row level security;
revoke all on public.game_email_preferences from public,anon,authenticated;
grant select on public.game_email_preferences to authenticated;
grant update(subscribed) on public.game_email_preferences to authenticated;
create policy game_email_preferences_read on public.game_email_preferences for select to authenticated
 using ((select auth.uid())=user_id and coalesce((select auth.jwt())->'app_metadata'->>'game_account','')='true');
create policy game_email_preferences_update on public.game_email_preferences for update to authenticated
 using ((select auth.uid())=user_id and coalesce((select auth.jwt())->'app_metadata'->>'game_account','')='true')
 with check ((select auth.uid())=user_id and coalesce((select auth.jwt())->'app_metadata'->>'game_account','')='true');

create table game_private.email_consent_history (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 subscribed boolean not null,
 changed_at timestamptz not null default now(),
 consent_version text not null
);
alter table game_private.email_consent_history enable row level security;
revoke all on game_private.email_consent_history from public,anon,authenticated;
create function game_private.record_email_preference() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and new.subscribed is not distinct from old.subscribed then return new; end if;
 new.consent_changed_at=now();new.consent_version='game-news-v1';
 insert into game_private.email_consent_history(user_id,subscribed,consent_version) values(new.user_id,new.subscribed,new.consent_version);
 return new;
end $$;
revoke all on function game_private.record_email_preference() from public,anon,authenticated;
create trigger record_game_email_preference before insert or update on public.game_email_preferences for each row execute function game_private.record_email_preference();

create function game_private.validate_new_game_user() returns trigger language plpgsql security definer set search_path='' as $$
declare n text:=lower(btrim(coalesce(new.raw_user_meta_data->>'account_name','')));
begin
 if not game_private.valid_account_name(n) or new.email is null or lower(new.email) like '%.invalid' then raise exception 'Invalid game account details' using errcode='22023'; end if;
 -- Auth owns email verification; never trust a user-supplied authorization flag.
 new.raw_app_meta_data:=coalesce(new.raw_app_meta_data,'{}'::jsonb)||jsonb_build_object('game_account',true,'account_name',n);
 return new;
end $$;
revoke all on function game_private.validate_new_game_user() from public,anon,authenticated;
create trigger validate_new_game_user before insert on auth.users for each row execute function game_private.validate_new_game_user();

create function game_private.initialize_new_game_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into game_private.account_names(user_id,account_name) values(new.id,new.raw_app_meta_data->>'account_name');
 insert into public.game_email_preferences(user_id,subscribed) values(new.id,coalesce(new.raw_user_meta_data->'marketing_opt_in'='true'::jsonb,false));
 return new;
end $$;
revoke all on function game_private.initialize_new_game_user() from public,anon,authenticated;
create trigger initialize_new_game_user after insert on auth.users for each row execute function game_private.initialize_new_game_user();

-- Only server-side code can look up the email for username sign-in.
-- Bound login attempts per account name, independent of IP headers supplied by clients.
create function public.game_login_lookup(p_name text) returns text language plpgsql security definer set search_path='' as $$
declare n int; addr text;
begin
 if p_name is null or p_name !~ '^[a-z0-9_]{3,24}$' then return null; end if;
 insert into game_private.registration_quota as q(bucket,period,attempts) values('login:'||p_name,date_trunc('minute',now()),1)
 on conflict(bucket) do update set attempts=case when q.period=excluded.period then q.attempts+1 else 1 end,period=excluded.period returning attempts into n;
 if n>8 then return null; end if;
 select u.email into addr from game_private.account_names a join auth.users u on u.id=a.user_id where a.account_name=p_name and u.email_confirmed_at is not null;
 return addr;
end $$;
revoke all on function public.game_login_lookup(text) from public,anon,authenticated;
grant execute on function public.game_login_lookup(text) to service_role;
