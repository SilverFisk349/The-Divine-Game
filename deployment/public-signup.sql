-- STAGED ONLY. Do not execute until the public launch and dashboard settings are approved.
-- Preserve the existing tester allowlist in production until this migration is actually needed.
begin;
create table if not exists game_private.terms_acknowledgements(
 user_id uuid primary key references auth.users(id) on delete cascade,
 terms_version text not null,
 age_confirmed boolean not null check(age_confirmed),
 acknowledged_at timestamptz not null default now()
);
alter table game_private.terms_acknowledgements enable row level security;
revoke all on game_private.terms_acknowledgements from public, anon, authenticated;
create or replace function game_private.public_signup_gate()
returns trigger language plpgsql security definer set search_path='' as $$
declare n integer; daily integer;
begin
 if new.email is null or new.is_anonymous or lower(new.email) like '%.invalid' then raise exception 'Invalid account details' using errcode='22023'; end if;
 if coalesce(new.raw_app_meta_data->>'provider','email')='email' then
  if coalesce(new.raw_user_meta_data->>'age_terms_confirmed','')<>'true' or coalesce(new.raw_user_meta_data->>'terms_version','')<>'2026-11-30' then raise exception 'Age and terms acknowledgement required' using errcode='22023'; end if;
 elsif coalesce(new.raw_app_meta_data->>'provider','')<>'google' then raise exception 'Unsupported account provider' using errcode='22023';
 end if;
 insert into game_private.registration_quota as q(bucket,period,attempts) values('public_signup_minute',date_trunc('minute',now()),1)
 on conflict(bucket) do update set attempts=case when q.period=excluded.period then q.attempts+1 else 1 end,period=excluded.period returning attempts into n;
 if n>10 then raise exception 'Registration temporarily limited' using errcode='P0001'; end if;
 insert into game_private.registration_quota as q(bucket,period,attempts) values('public_signup_day',date_trunc('day',now(),'UTC'),1)
 on conflict(bucket) do update set attempts=case when q.period=excluded.period then q.attempts+1 else 1 end,period=excluded.period returning attempts into daily;
 if daily>60 then raise exception 'Registration temporarily limited' using errcode='P0001'; end if;
 return new;
end $$;
revoke all on function game_private.public_signup_gate() from public,anon,authenticated;
create or replace function game_private.record_signup_terms()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.raw_app_meta_data->>'provider'='email' then
  insert into game_private.terms_acknowledgements(user_id,terms_version,age_confirmed) values(new.id,'2026-11-30',true) on conflict(user_id) do nothing;
 end if;
 return new;
end $$;
revoke all on function game_private.record_signup_terms() from public,anon,authenticated;
create or replace function game_private.complete_google_account_v2(p_name text,p_marketing boolean,p_terms_version text,p_age_confirmed boolean)
returns text language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); name text;
begin
 if uid is null or p_age_confirmed is distinct from true or p_terms_version is distinct from '2026-11-30' then raise exception 'Age and terms acknowledgement required' using errcode='22023'; end if;
 name:=game_private.complete_google_account(p_name,p_marketing);
 insert into game_private.terms_acknowledgements(user_id,terms_version,age_confirmed) values(uid,p_terms_version,true) on conflict(user_id) do update set terms_version=excluded.terms_version,age_confirmed=true,acknowledged_at=now();
 return name;
end $$;
revoke all on function game_private.complete_google_account_v2(text,boolean,text,boolean) from public,anon,authenticated;
grant execute on function game_private.complete_google_account_v2(text,boolean,text,boolean) to authenticated;
create or replace function public.complete_google_account_v2(p_name text,p_marketing boolean,p_terms_version text,p_age_confirmed boolean)
returns text language sql security invoker set search_path='' as $$select game_private.complete_google_account_v2(p_name,p_marketing,p_terms_version,p_age_confirmed)$$;
revoke all on function public.complete_google_account_v2(text,boolean,text,boolean) from public,anon,authenticated;
grant execute on function public.complete_google_account_v2(text,boolean,text,boolean) to authenticated;
-- Block outdated public onboarding routes; existing verified accounts continue to sign in.
revoke execute on function public.complete_google_account(text,boolean) from public,anon,authenticated;
revoke execute on function game_private.complete_google_account(text,boolean) from public,anon,authenticated;
-- Open public signups only when this complete migration is approved.
drop trigger restrict_preview_signup on auth.users;
create trigger public_signup_gate before insert on auth.users for each row execute function game_private.public_signup_gate();
create trigger record_signup_terms after insert on auth.users for each row execute function game_private.record_signup_terms();
notify pgrst,'reload schema';
commit;
