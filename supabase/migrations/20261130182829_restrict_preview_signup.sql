-- Temporary invited test gate. Remove the trigger before public account launch.
-- Tester email addresses must be inserted privately, never committed to this file.
create table game_private.preview_signup_allowlist(email text primary key check(email=lower(btrim(email))));
alter table game_private.preview_signup_allowlist enable row level security;
revoke all on game_private.preview_signup_allowlist from public,anon,authenticated;
create function game_private.restrict_preview_signup() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from game_private.preview_signup_allowlist a where a.email=lower(btrim(new.email))) then raise exception 'Registration is limited to invited testers' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function game_private.restrict_preview_signup() from public,anon,authenticated;
create trigger restrict_preview_signup before insert on auth.users for each row execute function game_private.restrict_preview_signup();
