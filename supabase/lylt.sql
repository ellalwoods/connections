-- Love You Long Time: syncing between your phone and laptop.
-- Run this once in Supabase: SQL Editor > New query > paste all of this > Run. It is safe to run again.
-- It only adds one table and two functions, all starting with lylt_. Everything stored is already encrypted by the app.

create table if not exists public.lylt_items (
  vault text not null,
  id    text not null,
  m     bigint not null,
  body  text not null,
  seq   bigint generated always as identity,
  primary key (vault, id)
);
create index if not exists lylt_items_seq on public.lylt_items (vault, seq);

-- Nobody can touch the table directly. The two functions below are the only way in, and need the vault's secret address.
alter table public.lylt_items enable row level security;
revoke all on public.lylt_items from public, anon, authenticated;

create or replace function public.lylt_pull(p_vault text, p_since bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  if p_vault !~ '^[0-9a-f]{64}$' then raise exception 'bad vault'; end if;
  select jsonb_build_object(
    'items', coalesce(jsonb_agg(jsonb_build_object('id', id, 'm', m, 'body', body, 'seq', seq) order by seq), '[]'::jsonb),
    'more', count(*) = 100) into r
  from (select id, m, body, seq from public.lylt_items where vault = p_vault and seq > coalesce(p_since, 0) order by seq limit 100) t;
  return r;
end $$;

create or replace function public.lylt_push(p_vault text, p_items jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare i jsonb; n integer := 0;
begin
  if p_vault !~ '^[0-9a-f]{64}$' then raise exception 'bad vault'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 100 then raise exception 'bad items'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_vault, 0));
  for i in select value from jsonb_array_elements(p_items) loop
    if length(i->>'id') > 80 or length(i->>'body') > 400000 or (i->>'m') is null then raise exception 'bad item'; end if;
    insert into public.lylt_items as t (vault, id, m, body)
      values (p_vault, i->>'id', (i->>'m')::bigint, i->>'body')
      on conflict (vault, id) do update set m = excluded.m, body = excluded.body, seq = default where excluded.m > t.m;
    n := n + 1;
  end loop;
  if (select count(*) from public.lylt_items where vault = p_vault) > 6000 then raise exception 'vault full'; end if;
  return n;
end $$;

revoke all on function public.lylt_pull(text, bigint), public.lylt_push(text, jsonb) from public;
grant execute on function public.lylt_pull(text, bigint), public.lylt_push(text, jsonb) to anon, authenticated;
notify pgrst, 'reload schema';
