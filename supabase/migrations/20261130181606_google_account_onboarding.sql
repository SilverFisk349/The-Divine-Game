-- Google onboarding: pending identities have no access to game data before completion.
CREATE OR REPLACE FUNCTION game_private.validate_new_game_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n text:=lower(btrim(coalesce(new.raw_user_meta_data->>'account_name','')));
begin
 if new.email is null or lower(new.email) like '%.invalid' or new.is_anonymous then raise exception 'Invalid game account details' using errcode='22023'; end if;
 if new.raw_app_meta_data->>'provider'='google' then
  new.raw_app_meta_data:=(coalesce(new.raw_app_meta_data,'{}'::jsonb)-'account_name')||jsonb_build_object('game_account',false);
  return new;
 end if;
 if coalesce(new.raw_app_meta_data->>'provider','email')<>'email' or not game_private.valid_account_name(n) then raise exception 'Invalid game account details' using errcode='22023'; end if;
 new.raw_app_meta_data:=coalesce(new.raw_app_meta_data,'{}'::jsonb)||jsonb_build_object('game_account',true,'account_name',n);
 return new;
end $function$;

CREATE OR REPLACE FUNCTION game_private.initialize_new_game_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.raw_app_meta_data->'game_account'='true'::jsonb then
  insert into game_private.account_names(user_id,account_name) values(new.id,new.raw_app_meta_data->>'account_name');
  insert into public.game_email_preferences(user_id,subscribed) values(new.id,coalesce(new.raw_user_meta_data->'marketing_opt_in'='true'::jsonb,false));
 end if;
 return new;
end $function$;

CREATE OR REPLACE FUNCTION game_private.complete_google_account(p_name text, p_marketing boolean DEFAULT false)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid(); n text:=lower(btrim(coalesce(p_name,''))); u auth.users%rowtype; existing text;
begin
 if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into u from auth.users where id=uid for update;
 if not found or u.email_confirmed_at is null or u.email is null or u.is_anonymous or not exists(select 1 from auth.identities i where i.user_id=uid and i.provider='google') then raise exception 'Verified Google account required' using errcode='42501'; end if;
 select account_name into existing from game_private.account_names where user_id=uid;
 if found then
  if existing<>n then raise exception 'Account name already chosen' using errcode='22023'; end if;
  return existing;
 end if;
 if not game_private.valid_account_name(n) then raise exception 'Invalid account name' using errcode='22023'; end if;
 insert into game_private.account_names(user_id,account_name) values(uid,n);
 insert into public.game_email_preferences(user_id,subscribed) values(uid,coalesce(p_marketing,false));
 update auth.users set raw_app_meta_data=coalesce(raw_app_meta_data,'{}'::jsonb)||jsonb_build_object('game_account',true,'account_name',n) where id=uid;
 return n;
end $function$;

CREATE OR REPLACE FUNCTION public.complete_google_account(p_name text, p_marketing boolean DEFAULT false)
 RETURNS text
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 select game_private.complete_google_account(p_name,p_marketing)
$function$;

revoke all on function game_private.complete_google_account(text,boolean) from public,anon,authenticated;
grant execute on function game_private.complete_google_account(text,boolean) to authenticated;
revoke all on function public.complete_google_account(text,boolean) from public,anon,authenticated;
grant execute on function public.complete_google_account(text,boolean) to authenticated;
