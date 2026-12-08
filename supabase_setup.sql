-- 《靜思語 3D 生活大冒險》Supabase 積分排行榜資料表建立腳本
-- 請至 Supabase Dashboard -> SQL Editor 貼上並執行以下 SQL

create table if not exists public.jingsi_leaderboard (
  id uuid primary key default gen_random_uuid(),
  session_id text not null unique,
  player_name text not null,
  score integer not null default 0,
  solved_count integer not null default 0,
  recycled_count integer not null default 0,
  avatar_style text default 'boy',
  is_completed boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_jingsi_leaderboard_score
  on public.jingsi_leaderboard (score desc, solved_count desc, updated_at asc);

alter table public.jingsi_leaderboard enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update on table public.jingsi_leaderboard to anon, authenticated;

drop policy if exists "Allow public read leaderboard" on public.jingsi_leaderboard;
create policy "Allow public read leaderboard"
  on public.jingsi_leaderboard for select
  using (true);

drop policy if exists "Allow public insert leaderboard" on public.jingsi_leaderboard;
create policy "Allow public insert leaderboard"
  on public.jingsi_leaderboard for insert
  with check (
    char_length(trim(player_name)) between 1 and 24
    and score >= 0
    and solved_count between 0 and 50
    and recycled_count >= 0
  );

drop policy if exists "Allow public update leaderboard" on public.jingsi_leaderboard;
create policy "Allow public update leaderboard"
  on public.jingsi_leaderboard for update
  using (true)
  with check (
    char_length(trim(player_name)) between 1 and 24
    and score >= 0
    and solved_count between 0 and 50
    and recycled_count >= 0
  );
