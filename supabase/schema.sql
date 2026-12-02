-- ============================================================================
-- Katedra · VŠFS Prep Studio — Supabase PostgreSQL Schema & RLS Policies
-- Paste this entire file into Supabase SQL Editor and click "Run".
-- ============================================================================

-- 1. User Profiles & Settings (exam dates, theme, anti-memorization threshold)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text default '',
  theme text not null default 'light' check (theme in ('light', 'dark')),
  swap_threshold integer not null default 3 check (swap_threshold between 2 and 5),
  exam_dates jsonb not null default '{"private-law":"2026-12-18","accounting":"2026-12-21","economics":"2026-12-16"}'::jsonb,
  streak_days integer not null default 0,
  last_study_date date,
  updated_at timestamptz not null default now()
);

-- 2. Per-Question Variant Progress (Successive Relearning + 3/3 Auto-Swap + Mistakes Pool)
create table if not exists public.question_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null,
  concept_id text not null,
  subject text not null check (subject in ('private-law', 'accounting', 'economics')),
  topic_number integer not null default 1,
  variant_index integer not null default 1,
  correct_count integer not null default 0,
  wrong_count integer not null default 0,
  consecutive_correct integer not null default 0,
  in_mistake_pool boolean not null default false,
  mistake_clear_streak integer not null default 0,
  last_confidence text check (last_confidence in ('guess', 'unsure', 'sure')),
  high_confidence_error boolean not null default false,
  is_retired boolean not null default false,
  next_review_at timestamptz,
  last_answered_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

-- 3. Completed Study Sessions & Exam Mocks
create table if not exists public.study_sessions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (subject in ('private-law', 'accounting', 'economics', 'all')),
  mode text not null check (mode in ('smart', 'mistakes', 'exam', 'interleaved')),
  total_questions integer not null default 0,
  correct_answers integer not null default 0,
  high_confidence_errors integer not null default 0,
  predicted_grade text,
  duration_seconds integer not null default 0,
  completed_at timestamptz not null default now()
);

-- 4. User Personal Glossary (Saved Inline-Translated Terms)
create table if not exists public.saved_terms (
  user_id uuid not null references auth.users(id) on delete cascade,
  term_key text not null,
  term text not null,
  translation_ru text not null,
  note text,
  subject text not null check (subject in ('private-law', 'accounting', 'economics')),
  saved_at timestamptz not null default now(),
  primary key (user_id, term_key)
);

-- Helpful indexes for fast sync on login
create index if not exists idx_question_progress_user_subject
  on public.question_progress (user_id, subject);

create index if not exists idx_study_sessions_user_completed
  on public.study_sessions (user_id, completed_at desc);

create index if not exists idx_saved_terms_user
  on public.saved_terms (user_id);

-- ============================================================================
-- Enable Row Level Security (RLS) on all 4 tables
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.question_progress enable row level security;
alter table public.study_sessions enable row level security;
alter table public.saved_terms enable row level security;

-- Profiles policies
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

-- Question Progress policies
drop policy if exists "question_progress_all_own" on public.question_progress;
create policy "question_progress_all_own" on public.question_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Study Sessions policies
drop policy if exists "study_sessions_all_own" on public.study_sessions;
create policy "study_sessions_all_own" on public.study_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Saved Terms policies
drop policy if exists "saved_terms_all_own" on public.saved_terms;
create policy "saved_terms_all_own" on public.saved_terms
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Auto-create profile row when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
