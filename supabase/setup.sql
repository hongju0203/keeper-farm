-- 기기 연동용 저장소. Supabase 프로젝트의 SQL Editor에 그대로 붙여 넣고 한 번 실행한다.
-- 표는 직접 읽고 쓸 수 없게 잠그고, 가족 코드를 아는 기기만 아래 두 함수로 접근한다.

create table if not exists public.farms (
  code text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.farms enable row level security;  -- 정책을 만들지 않으므로 직접 접근은 모두 막힌다

create or replace function public.get_farm(p_code text)
returns jsonb language sql security definer set search_path = public as $$
  select state from farms where code = p_code;
$$;

create or replace function public.put_farm(p_code text, p_state jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if length(p_code) < 8 then raise exception 'code too short'; end if;
  insert into farms (code, state) values (p_code, p_state)
  on conflict (code) do update set state = excluded.state, updated_at = now();
end;
$$;

revoke all on function public.get_farm(text), public.put_farm(text, jsonb) from public;
grant execute on function public.get_farm(text), public.put_farm(text, jsonb) to anon;
