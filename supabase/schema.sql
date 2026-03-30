-- ============================================================
-- Prode 2026 — Database Schema
-- Run this in Supabase SQL Editor
-- ============================================================

-- Profiles (extends auth.users)
create table profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  display_name text not null,
  email text not null,
  created_at timestamptz default now()
);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Leagues
create table leagues (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  entry_fee numeric(10,2) not null default 0,
  prize_pool numeric(10,2) not null default 0,
  prize_split jsonb not null default '{"1": 0.6, "2": 0.3, "3": 0.1}',
  admin_id uuid references profiles(id) not null,
  invite_token text unique not null default encode(gen_random_bytes(16), 'hex'),
  created_at timestamptz default now()
);

-- League members
create table league_members (
  id uuid default gen_random_uuid() primary key,
  league_id uuid references leagues(id) on delete cascade not null,
  user_id uuid references profiles(id) on delete cascade not null,
  paid boolean not null default false,
  joined_at timestamptz default now(),
  unique(league_id, user_id)
);

-- Matches
create type match_status as enum ('scheduled', 'live', 'finished', 'postponed');
create type match_round as enum (
  'group', 'round_of_32', 'round_of_16',
  'quarterfinal', 'semifinal', 'third_place', 'final'
);

create table matches (
  id uuid default gen_random_uuid() primary key,
  home_team text not null,
  away_team text not null,
  home_flag text not null default '',
  away_flag text not null default '',
  kickoff_at timestamptz not null,
  round match_round not null,
  group_name text,
  api_football_id integer unique,
  status match_status not null default 'scheduled',
  predictions_open boolean not null default false
);

-- Match results
create table match_results (
  id uuid default gen_random_uuid() primary key,
  match_id uuid references matches(id) unique not null,
  home_score integer not null,
  away_score integer not null,
  home_score_et integer,
  away_score_et integer,
  winner text check (winner in ('home', 'away', 'draw')) not null,
  confirmed_at timestamptz default now()
);

-- AI predictions (canonical set, copied to users on first open)
create table ai_predictions (
  id uuid default gen_random_uuid() primary key,
  match_id uuid references matches(id) unique not null,
  home_score integer not null,
  away_score integer not null,
  confidence text check (confidence in ('high', 'medium', 'low')) not null,
  reasoning text not null,
  generated_at timestamptz default now()
);

-- User predictions
create table predictions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  match_id uuid references matches(id) on delete cascade not null,
  home_score integer not null,
  away_score integer not null,
  submitted_at timestamptz default now(),
  locked_at timestamptz,
  ai_confidence text check (ai_confidence in ('high', 'medium', 'low')),
  ai_reasoning text,
  unique(user_id, match_id)
);

-- User points (one row per user per match, after result confirmed)
create table user_points (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  match_id uuid references matches(id) on delete cascade not null,
  points integer not null default 0,
  breakdown text check (breakdown in ('exact', 'result', 'zero')) not null,
  unique(user_id, match_id)
);

-- Email logs (dedup guard)
create table email_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  email_type text not null,
  reference_id text,
  sent_at timestamptz default now(),
  unique(user_id, email_type, reference_id)
);

-- ============================================================
-- Rankings view
-- ============================================================
create or replace view rankings as
select
  p.id as user_id,
  p.display_name,
  coalesce(sum(up.points), 0)::integer as total_points,
  coalesce(count(up.id) filter (where up.breakdown = 'exact'), 0)::integer as exact_scores,
  rank() over (order by coalesce(sum(up.points), 0) desc, coalesce(count(up.id) filter (where up.breakdown = 'exact'), 0) desc) as rank,
  min(pred.submitted_at) as first_submitted_at
from profiles p
left join user_points up on up.user_id = p.id
left join predictions pred on pred.user_id = p.id
group by p.id, p.display_name;

-- ============================================================
-- Row Level Security
-- ============================================================

alter table profiles enable row level security;
alter table leagues enable row level security;
alter table league_members enable row level security;
alter table matches enable row level security;
alter table match_results enable row level security;
alter table ai_predictions enable row level security;
alter table predictions enable row level security;
alter table user_points enable row level security;
alter table email_logs enable row level security;

-- Profiles: own row only
create policy "Users can read own profile" on profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);

-- Leagues: members can read their league
create policy "Members can read their league" on leagues for select
  using (exists (
    select 1 from league_members lm
    where lm.league_id = id and lm.user_id = auth.uid()
  ));

-- League members: members can see others in same league
create policy "Members can read league members" on league_members for select
  using (exists (
    select 1 from league_members lm
    where lm.league_id = league_id and lm.user_id = auth.uid()
  ));

create policy "Users can join leagues" on league_members for insert
  with check (user_id = auth.uid());

-- Matches: all authenticated users can read
create policy "Authenticated users can read matches" on matches for select
  using (auth.role() = 'authenticated');

-- Match results: all authenticated users can read
create policy "Authenticated users can read results" on match_results for select
  using (auth.role() = 'authenticated');

-- AI predictions: authenticated users can read
create policy "Authenticated users can read ai predictions" on ai_predictions for select
  using (auth.role() = 'authenticated');

-- Predictions: users manage own, can read others' in same league
create policy "Users can read own predictions" on predictions for select
  using (user_id = auth.uid());
create policy "Users can insert own predictions" on predictions for insert
  with check (user_id = auth.uid());
create policy "Users can update own unlocked predictions" on predictions for update
  using (user_id = auth.uid() and locked_at is null);

-- User points: all league members can read (for leaderboard)
create policy "Authenticated users can read points" on user_points for select
  using (auth.role() = 'authenticated');

-- Email logs: own only
create policy "Users can read own email logs" on email_logs for select
  using (user_id = auth.uid());
