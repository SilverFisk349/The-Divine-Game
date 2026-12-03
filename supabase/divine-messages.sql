begin;
create table if not exists game_private.divine_messages (
 id uuid primary key default gen_random_uuid(),
 title text not null check (char_length(btrim(title)) between 1 and 100),
 body text not null check (char_length(btrim(body)) between 1 and 4000),
 kind text not null check (kind in ('message','update','event','important')),
 published_at timestamptz not null default clock_timestamp(),
 withdrawn_at timestamptz
);
create table if not exists game_private.divine_message_recipients (
 message_id uuid not null references game_private.divine_messages(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 read_at timestamptz,
 primary key(message_id,user_id)
);
create index if not exists divine_message_recipient_user on game_private.divine_message_recipients(user_id,message_id);
alter table game_private.divine_messages enable row level security;
alter table game_private.divine_message_recipients enable row level security;
revoke all on game_private.divine_messages,game_private.divine_message_recipients from public,anon,authenticated;
-- Database operator only; takes an immutable recipient snapshot in the same statement.
create or replace function game_private.publish_divine_message(p_title text,p_body text,p_kind text,p_id uuid default gen_random_uuid())
returns jsonb language plpgsql set search_path='' as $$
declare n bigint; stamp timestamptz;
begin
 if p_id is null then raise exception 'Missing message ID'; end if;
 insert into game_private.divine_messages(id,title,body,kind)
 values(p_id,btrim(p_title),btrim(p_body),p_kind)
 on conflict(id) do nothing returning published_at into stamp;
 if stamp is not null then
  insert into game_private.divine_message_recipients(message_id,user_id)
  select p_id,u.id from auth.users u join game_private.account_names a on a.user_id=u.id
  where u.raw_app_meta_data->>'game_account'='true' and u.created_at<=stamp;
 end if;
 select count(*) into n from game_private.divine_message_recipients where message_id=p_id;
 return jsonb_build_object('id',p_id,'recipients',n);
end $$;
revoke all on function game_private.publish_divine_message(text,text,text,uuid) from public,anon,authenticated;
create or replace function game_private.divine_message_api(p_action text,p_id uuid,p_title text,p_body text,p_kind text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); answer jsonb;
begin
 if uid is null or not exists(select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null and u.raw_app_meta_data->>'game_account'='true') then raise exception 'Access denied' using errcode='42501'; end if;
 if exists(select 1 from game_private.account_restrictions a where a.user_id=uid) then raise exception 'Access denied' using errcode='42501'; end if;
 if p_action='inbox' then
  select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'title',m.title,'body',m.body,'kind',m.kind,'published_at',m.published_at,'read_at',r.read_at) order by m.published_at desc,m.id desc),'[]'::jsonb) into answer
  from game_private.divine_message_recipients r join game_private.divine_messages m on m.id=r.message_id where r.user_id=uid and m.withdrawn_at is null;
  return answer;
 elsif p_action='read' then
  update game_private.divine_message_recipients r set read_at=coalesce(r.read_at,clock_timestamp()) where r.user_id=uid and r.message_id=p_id and exists(select 1 from game_private.divine_messages m where m.id=p_id and m.withdrawn_at is null);
  return jsonb_build_object('ok',found);
 end if;
 if not game_private.operator_allowed() then raise exception 'Access denied' using errcode='42501'; end if;
 if p_action='publish' then
  return game_private.publish_divine_message(p_title,p_body,p_kind,p_id);
 elsif p_action='withdraw' then
  update game_private.divine_messages set withdrawn_at=coalesce(withdrawn_at,clock_timestamp()) where id=p_id;
  return jsonb_build_object('ok',found);
 elsif p_action='admin' then
  select coalesce(jsonb_agg(to_jsonb(x) order by x.published_at desc,x.id desc),'[]'::jsonb) into answer from
   (select m.*,count(r.user_id) recipients,count(r.read_at) reads from game_private.divine_messages m left join game_private.divine_message_recipients r on r.message_id=m.id group by m.id order by m.published_at desc limit 200)x;
  return answer;
 end if;
 raise exception 'Invalid action';
end $$;
revoke all on function game_private.divine_message_api(text,uuid,text,text,text) from public,anon,authenticated;
grant execute on function game_private.divine_message_api(text,uuid,text,text,text) to authenticated;
create or replace function public.divine_messages(p_action text,p_id uuid default null,p_title text default null,p_body text default null,p_kind text default null)
returns jsonb language sql security invoker set search_path='' as $$select game_private.divine_message_api(p_action,p_id,p_title,p_body,p_kind)$$;
revoke all on function public.divine_messages(text,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.divine_messages(text,uuid,text,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
