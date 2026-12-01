-- Keep the last completed champion temple while a new champion decides.
begin;
-- Bootstrap the pre-temple champion with the original standard temple.
-- Only old-format fallen heroes can be used; pending new heroes are never seeded.
with raw as (
 select s.user_id,g
 from public.game_saves s cross join lateral jsonb_array_elements(
 case when jsonb_typeof(s.payload->'graveyard')='array' then s.payload->'graveyard' else '[]'::jsonb end) g
 where not exists(select 1 from game_private.account_restrictions r where r.user_id=s.user_id)
 and jsonb_typeof(g)='object' and not(g?'templeUnlocks')
 and length(g->>'id') between 1 and 100 and length(btrim(g->>'name')) between 1 and 60
), parsed as (
 select user_id,g->>'id' life_id,
 case when g->>'score'~'^[0-9]{1,12}$' then (g->>'score')::bigint end score,
 case when g->>'level'~'^[0-9]{1,7}$' then (g->>'level')::integer end level,
 case when g->>'days'~'^[0-9]{1,8}$' then (g->>'days')::integer end days,
 case when g->>'at'~'^[0-9]{1,15}$' then (g->>'at')::bigint end at,
 case when g->>'kills'~'^[0-9]{1,12}$' then (g->>'kills')::bigint end kills
 from raw
), legacy_champion as (
 select md5(user_id::text||':'||life_id) public_id
 from parsed where score is not null and level>0 and days>0 and at is not null and kills is not null
 order by score desc,level desc,days desc,at,user_id,life_id limit 1
)
insert into game_private.temple_designs(public_id,parts)
select public_id,'[]'::jsonb from legacy_champion
on conflict do nothing;

create or replace function game_private.graveyard_leaderboard_with_temple()
returns jsonb language plpgsql stable security definer set search_path to ''
as $fn$
declare rankings jsonb; active jsonb; design jsonb; decided boolean;
begin
 rankings:=game_private.graveyard_leaderboard();
 if jsonb_array_length(rankings)=0 then return rankings; end if;
 select t.parts into design from game_private.temple_designs t where t.public_id=rankings#>>'{0,id}';
 decided:=found;
 -- The highest ranked FINALIZED hero supplies the global temple.
 select jsonb_build_object('id',r.hero->>'id','name',r.hero->>'name',
 'parts',case when t.parts='[]'::jsonb then null else t.parts end)
 into active
 from jsonb_array_elements(rankings) with ordinality as r(hero,position)
 join game_private.temple_designs t on t.public_id=r.hero->>'id'
 order by r.position limit 1;
 rankings:=jsonb_set(rankings,'{0,templeActive}',coalesce(active,'null'::jsonb),true);
 rankings:=jsonb_set(rankings,'{0,templeDecisionReady}',to_jsonb(decided),true);
 -- Preserve the existing field for clients predating this migration.
 if decided and design<>'[]'::jsonb then rankings:=jsonb_set(rankings,'{0,templeDesign}',design,true);end if;
 return rankings;
end
$fn$;
revoke all on function game_private.graveyard_leaderboard_with_temple() from public, anon;
grant execute on function game_private.graveyard_leaderboard_with_temple() to authenticated;

create or replace function game_private.publish_temple_design(p_life_id text,p_parts jsonb,p_tab text)
returns boolean language plpgsql security definer set search_path to ''
as $fn$
declare u uuid:=auth.uid(); public_id text; champion jsonb; fallen jsonb; style integer; unlocks integer; inserted integer;
begin
 if u is null or coalesce(auth.jwt()->'app_metadata'->>'game_account','')<>'true'
 or exists(select 1 from game_private.account_restrictions where user_id=u) then
  raise exception 'Game account required' using errcode='42501';
 end if;
 if p_life_id is null or length(p_life_id) not between 1 and 100 or p_tab is null then
  raise exception 'Invalid life or session' using errcode='22023';
 end if;
 select g into fallen from public.game_saves s cross join lateral jsonb_array_elements(
  case when jsonb_typeof(s.payload->'graveyard')='array' then s.payload->'graveyard' else '[]'::jsonb end) g
  where s.user_id=u and s.active_tab=p_tab and g->>'id'=p_life_id limit 1;
 if fallen is null then raise exception 'Fallen hero or active session not found' using errcode='42501'; end if;
 public_id:=md5(u::text||':'||p_life_id);
 champion:=game_private.graveyard_leaderboard()->0;
 if champion->>'id' is distinct from public_id then raise exception 'Only the current champion can publish' using errcode='42501'; end if;
 style:=coalesce((champion->>'graveStyle')::integer,0);
 unlocks:=case when fallen->>'templeUnlocks'~'^[0-9]{1,2}$' then least(15,(fallen->>'templeUnlocks')::integer) else 0 end;
 if p_parts is distinct from '[]'::jsonb and not game_private.temple_valid_design(p_parts,style,unlocks) then raise exception 'Invalid temple parts or quantity' using errcode='22023'; end if;
 insert into game_private.temple_designs as t(public_id,parts) values(public_id,p_parts) on conflict on constraint temple_designs_pkey do nothing;
 get diagnostics inserted=row_count;
 if inserted=0 and not exists(select 1 from game_private.temple_designs t where t.public_id=md5(u::text||':'||p_life_id) and t.parts=p_parts) then
  raise exception 'This hero has already published a design' using errcode='23505';
 end if;
 return true;
end
$fn$;
revoke all on function game_private.publish_temple_design(text,jsonb,text) from public, anon;
grant execute on function game_private.publish_temple_design(text,jsonb,text) to authenticated;


commit;
