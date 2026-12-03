create or replace function game_private.temple_standard_parts() returns jsonb language sql immutable set search_path to '' as $$ select '[{"id":103,"x":1,"y":9,"r":0},{"id":103,"x":6,"y":9,"r":0},{"id":11,"x":2,"y":5,"r":0},{"id":11,"x":4,"y":5,"r":0},{"id":11,"x":6,"y":5,"r":0},{"id":11,"x":8,"y":5,"r":0},{"id":11,"x":2,"y":7,"r":0},{"id":11,"x":4,"y":7,"r":0},{"id":11,"x":6,"y":7,"r":0},{"id":11,"x":8,"y":7,"r":0},{"id":101,"x":1,"y":5,"r":0},{"id":101,"x":4,"y":5,"r":0},{"id":101,"x":7,"y":5,"r":0},{"id":101,"x":10,"y":5,"r":0},{"id":102,"x":5,"y":6,"r":0},{"id":105,"x":3,"y":6,"r":0},{"id":105,"x":8,"y":6,"r":0},{"id":100,"x":1,"y":2,"r":0},{"id":104,"x":4,"y":9,"r":0}]'::jsonb $$;
revoke all on function game_private.temple_standard_parts() from public, anon, authenticated;
create or replace function game_private.temple_valid_design_v2(p_parts jsonb,p_style integer,p_unlocks integer,p_base jsonb)
returns boolean language plpgsql immutable set search_path to '' as $fn$
declare part jsonb; i int;k int;v int;x int;y int;r int;w int;h int;q int;strength int;basic int;alt int;n int; m int; dx int;dy int; changed boolean;
ws int[]:=array[3,2,3,1,2,1,1,2,1,1];hs int[]:=array[1,2,2,3,4,2,1,1,2,2];qs int[]:=array[5,8,4,4,2,2,3,2,2,2];
ew int[]:=array[10,1,2,5,4,1];eh int[]:=array[3,4,3,1,1,2];
palette int[]:=array[5];counts int[]:=array_fill(0,array[106]); inherited int[]:=array_fill(0,array[106]); seen text[]:=array[]::text[];
xs int[]:=array[]::int[];ys int[]:=array[]::int[];rs int[]:=array[]::int[];bs int[]:=array[]::int[]; connected boolean[]; position_key text; ground int:=0; z int;
begin
 if p_parts is null or jsonb_typeof(p_parts)<>'array' then return false;end if;
 n:=jsonb_array_length(p_parts);if n<8 or n>46 then return false;end if;
 p_style:=greatest(0,least(1023,coalesce(p_style,0)));p_unlocks:=greatest(0,least(15,coalesce(p_unlocks,0)));
 for i in 0..3 loop if (p_unlocks & (1<<i))<>0 then palette:=array_append(palette,6+i);end if;end loop;
 for part in select value from jsonb_array_elements(coalesce(p_base,game_private.temple_standard_parts())) loop
  i:=(part->>'id')::int;if i between 0 and 105 then inherited[i+1]:=inherited[i+1]+1;end if;
 end loop;
 for part in select value from jsonb_array_elements(p_parts) loop
 if jsonb_typeof(part)<>'object' or part-array['id','x','y','r','z']<>'{}'::jsonb then return false;end if;
 if not coalesce(jsonb_typeof(part->'id')='number' and (part->>'id')~'^[0-9]{1,3}$' and jsonb_typeof(part->'x')='number' and (part->>'x')~'^[0-9]{1,2}$' and jsonb_typeof(part->'y')='number' and (part->>'y')~'^[0-9]{1,2}$' and jsonb_typeof(part->'r')='number' and (part->>'r')~'^[0-3]$',false) then return false;end if;
 i:=(part->>'id')::int;x:=(part->>'x')::int;y:=(part->>'y')::int;r:=(part->>'r')::int;if i>105 then return false;end if;
 q:=0;
 if i<100 then
 k:=i/10;v:=i%10;strength:=(p_style>>(2*(k%5)))&3;basic:=(k+strength)%5;alt:=palette[1+(k+strength)%array_length(palette,1)];
 if v=basic then q:=qs[k+1];elsif v=alt then q:=greatest(1,(qs[k+1]+1)/2);end if;
 w:=ws[k+1];h:=hs[k+1];if r%2=1 then w:=hs[k+1];h:=ws[k+1];end if;
 else w:=ew[i-99];h:=eh[i-99];if r%2=1 then w:=eh[i-99];h:=ew[i-99];end if;end if;
 counts[i+1]:=counts[i+1]+1;if counts[i+1]>greatest(q,inherited[i+1]) or x+w>12 or y+h>10 then return false;end if;
 if part ? 'z' then
  if not coalesce(jsonb_typeof(part->'z')='number' and (part->>'z')~'^[0-2]$',false) then return false;end if;
  z:=(part->>'z')::int;
 else
  z:=case when (i<100 and i/10 in (0,1,4,7)) or i=103 then 0 when (i<100 and i/10 in (3,5,6)) or i in (101,102,105) then 1 else 2 end;
 end if;
 position_key:=i||':'||x||':'||y||':'||r||':'||z;if position_key=any(seen) then return false;end if;seen:=array_append(seen,position_key);
 xs:=array_append(xs,x);ys:=array_append(ys,y);rs:=array_append(rs,x+w);bs:=array_append(bs,y+h);if y+h=10 then ground:=array_length(xs,1);end if;
 end loop;
 if ground=0 then return false;end if;
 connected:=array_fill(false,array[n]);connected[ground]:=true;
 loop changed:=false;
 for i in 1..n loop if connected[i] then for m in 1..n loop if not connected[m] then
 dx:=least(rs[i],rs[m])-greatest(xs[i],xs[m]);dy:=least(bs[i],bs[m])-greatest(ys[i],ys[m]);
 if dx>=0 and dy>=0 and (dx>0 or dy>0) then connected[m]:=true;changed:=true;end if;
 end if;end loop;end if;end loop;
 exit when not changed;end loop;
 return not(false=any(connected));
end $fn$;
revoke all on function game_private.temple_valid_design_v2(jsonb,integer,integer,jsonb) from public, anon, authenticated;
create or replace function game_private.publish_temple_design(p_life_id text,p_parts jsonb,p_tab text)
returns boolean language plpgsql security definer set search_path to ''
as $fn$
declare u uuid:=auth.uid(); public_id text; champion jsonb; fallen jsonb; style integer; unlocks integer; inserted integer; previous_parts jsonb;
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
 select t.parts into previous_parts from jsonb_array_elements(game_private.graveyard_leaderboard()) with ordinality as r(hero,pos) join game_private.temple_designs t on t.public_id=r.hero->>'id' where t.public_id<>md5(u::text||':'||p_life_id) order by r.pos limit 1;
 if previous_parts is null or previous_parts='[]'::jsonb then previous_parts:=game_private.temple_standard_parts();end if;
 if exists(select 1 from game_private.temple_designs t where t.public_id=md5(u::text||':'||p_life_id) and t.parts=p_parts) then return true;end if;
 if p_parts is distinct from '[]'::jsonb and not game_private.temple_valid_design_v2(p_parts,style,unlocks,previous_parts) then raise exception 'Invalid temple parts or quantity' using errcode='22023'; end if;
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


