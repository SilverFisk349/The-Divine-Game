-- Phase II temple designs. The original graveyard ordering remains authoritative.
begin;
create table if not exists game_private.temple_designs (
 public_id text primary key check (public_id ~ '^[0-9a-f]{32}$'),
 parts jsonb not null check (jsonb_typeof(parts)='array'),
 created_at timestamptz not null default now()
);
alter table game_private.temple_designs enable row level security;
revoke all on game_private.temple_designs from public, anon, authenticated;

create or replace function game_private.temple_valid_design(p_parts jsonb,p_style integer,p_unlocks integer)
returns boolean language plpgsql immutable set search_path to ''
as $fn$
declare
 part jsonb; i integer; k integer; v integer; x integer; y integer; r integer;
 w integer; h integer; q integer; strength integer; basic integer; alt integer;
 ws integer[]:=array[3,2,3,1,2,1,1,2,1,1];
 hs integer[]:=array[1,2,2,3,4,2,1,1,2,2];
 qs integer[]:=array[5,8,4,4,2,2,3,2,2,2];
 palette integer[]:=array[5];
 counts integer[]:=array_fill(0,array[100]);
 categories boolean[]:=array_fill(false,array[10]);
 seen text[]:=array[]::text[]; position_key text;
begin
 if p_parts is null or jsonb_typeof(p_parts)<>'array' then return false; end if;
 if jsonb_array_length(p_parts)>46 or jsonb_array_length(p_parts)<4 then return false; end if;
 p_style:=greatest(0,least(1023,coalesce(p_style,0)));
 p_unlocks:=greatest(0,least(15,coalesce(p_unlocks,0)));
 for i in 0..3 loop
  if (p_unlocks & (1<<i))<>0 then palette:=array_append(palette,6+i); end if;
 end loop;
 for part in select value from jsonb_array_elements(p_parts) loop
  if jsonb_typeof(part)<>'object' or part-array['id','x','y','r']<>'{}'::jsonb then return false; end if;
  if not coalesce(jsonb_typeof(part->'id')='number' and (part->>'id')~'^[0-9]{1,2}$'
    and jsonb_typeof(part->'x')='number' and (part->>'x')~'^[0-9]{1,2}$'
    and jsonb_typeof(part->'y')='number' and (part->>'y')~'^[0-9]{1,2}$'
    and jsonb_typeof(part->'r')='number' and (part->>'r')~'^[0-3]$',false) then return false; end if;
  i:=(part->>'id')::integer; x:=(part->>'x')::integer; y:=(part->>'y')::integer; r:=(part->>'r')::integer;
  if i>99 then return false; end if;
  k:=i/10; v:=i%10; strength:=(p_style>>(2*(k%5)))&3;
  basic:=(k+strength)%5; alt:=palette[1+(k+strength)%array_length(palette,1)];
  if v=basic then q:=qs[k+1];
  elsif v=alt then q:=greatest(1,(qs[k+1]+1)/2);
  else return false; end if;
  counts[i+1]:=counts[i+1]+1;
  if counts[i+1]>q then return false; end if;
  w:=ws[k+1]; h:=hs[k+1];
  if r%2=1 then w:=hs[k+1]; h:=ws[k+1]; end if;
  if x+w>12 or y+h>10 then return false; end if;
  position_key:=i::text||':'||x::text||':'||y::text||':'||r::text;
  if position_key=any(seen) then return false; end if;
  seen:=array_append(seen,position_key); categories[k+1]:=true;
 end loop;
 return categories[1] and categories[2] and categories[3] and categories[6];
end
$fn$;
revoke all on function game_private.temple_valid_design(jsonb,integer,integer) from public, anon, authenticated;

create or replace function game_private.graveyard_leaderboard_with_temple()
returns jsonb language plpgsql stable security definer set search_path to ''
as $fn$
declare rankings jsonb; design jsonb;
begin
 -- Existing ranking function also enforces game-account and suspension checks.
 rankings:=game_private.graveyard_leaderboard();
 if jsonb_array_length(rankings)=0 then return rankings; end if;
 select t.parts into design from game_private.temple_designs t where t.public_id=rankings#>>'{0,id}';
 if design is not null then
  rankings:=jsonb_set(rankings,'{0,templeDesign}',design,true);
 end if;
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
 if not game_private.temple_valid_design(p_parts,style,unlocks) then raise exception 'Invalid temple parts or quantity' using errcode='22023'; end if;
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

create or replace function public.publish_temple_design(p_life_id text,p_parts jsonb,p_tab text)
returns boolean language sql security invoker set search_path to ''
as $fn$ select game_private.publish_temple_design(p_life_id,p_parts,p_tab) $fn$;
revoke all on function public.publish_temple_design(text,jsonb,text) from public, anon;
grant execute on function public.publish_temple_design(text,jsonb,text) to authenticated;

create or replace function public.graveyard_leaderboard()
returns jsonb language sql stable security invoker set search_path to ''
as $fn$ select game_private.graveyard_leaderboard_with_temple() $fn$;
revoke all on function public.graveyard_leaderboard() from public, anon;
grant execute on function public.graveyard_leaderboard() to authenticated;
commit;
