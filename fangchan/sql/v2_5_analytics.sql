-- 爱夸经纪人 v2.5 统计底座（第 1-10 条）
create table if not exists public.user_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  first_open_at timestamptz not null default now(),
  last_open_at timestamptz not null default now(),
  client_new int not null default 0,
  follow_add int not null default 0,
  primary key (user_id, day)
);
alter table public.user_daily enable row level security;
drop policy if exists ud_sel on public.user_daily;
drop policy if exists ud_ins on public.user_daily;
drop policy if exists ud_upd on public.user_daily;
create policy ud_sel on public.user_daily for select to authenticated using (auth.uid() = user_id);
create policy ud_ins on public.user_daily for insert to authenticated with check (auth.uid() = user_id);
create policy ud_upd on public.user_daily for update to authenticated using (auth.uid() = user_id);
grant select, insert, update on public.user_daily to authenticated;

create table if not exists public.crm_daily_stat (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  clients_total int not null default 0,
  clients_new int not null default 0,
  follow_total int not null default 0,
  follow_due int not null default 0,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.crm_daily_stat enable row level security;
drop policy if exists cds_sel on public.crm_daily_stat;
drop policy if exists cds_ins on public.crm_daily_stat;
drop policy if exists cds_upd on public.crm_daily_stat;
create policy cds_sel on public.crm_daily_stat for select to authenticated using (auth.uid() = user_id);
create policy cds_ins on public.crm_daily_stat for insert to authenticated with check (auth.uid() = user_id);
create policy cds_upd on public.crm_daily_stat for update to authenticated using (auth.uid() = user_id);
grant select, insert, update on public.crm_daily_stat to authenticated;

create index if not exists crm_events_user_time on public.crm_events(user_id, created_at desc);
grant select, insert on public.crm_events to authenticated;
