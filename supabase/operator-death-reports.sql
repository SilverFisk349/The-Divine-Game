-- Authorized operator only; ordinary users cannot read other players' diagnostic reports.
create or replace function game_private.admin_death_reports()
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare answer jsonb;
begin
 if not game_private.operator_allowed() then raise exception 'Access denied' using errcode='42501'; end if;
 select coalesce(jsonb_agg(to_jsonb(d) order by d.at desc nulls last),'[]'::jsonb) into answer
 from (
  select left(g->>'name',80) as hero, left(g->>'heroClass',64) as class, left(g->>'zone',64) as zone, left(g->>'cause',180) as cause,
   game_private.operator_num(g->'level') as level,
   case when g->>'at' ~ '^[0-9]{1,15}$' then (g->>'at')::bigint end as at,
   case when jsonb_typeof(g->'deathReport')='object' and octet_length((g->'deathReport')::text)<=24000 then g->'deathReport' else null end as report
  from public.game_saves s cross join lateral jsonb_array_elements(case when jsonb_typeof(s.payload->'graveyard')='array' then s.payload->'graveyard' else '[]'::jsonb end) g
  where jsonb_typeof(g)='object' and jsonb_typeof(g->'deathReport')='object'
  order by 6 desc nulls last limit 30
 ) d;
 return answer;
end $$;
revoke all on function game_private.admin_death_reports() from public, anon, authenticated;
grant execute on function game_private.admin_death_reports() to authenticated;
create or replace function public.admin_death_reports()
returns jsonb language sql stable security invoker set search_path to '' as $$ select game_private.admin_death_reports() $$;
revoke all on function public.admin_death_reports() from public, anon, authenticated;
grant execute on function public.admin_death_reports() to authenticated;
