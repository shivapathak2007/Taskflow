-- TaskFlow AI — Supabase PostgreSQL Schema
-- Run this entire script in the Supabase SQL Editor.

create extension if not exists "pgcrypto";

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text unique not null,
  password_hash text not null,
  previous_password_hashes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- Safe migration if users / task_runs tables already exist
alter table public.users
  add column if not exists previous_password_hashes jsonb not null default '[]'::jsonb;

alter table public.task_runs
  drop constraint if exists task_runs_mode_check;

alter table public.task_runs
  add constraint task_runs_mode_check check (mode in ('auto', 'event', 'research', 'schedule', 'tutor'));

create table if not exists public.password_resets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  used boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.task_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  mode text not null default 'auto' check (mode in ('auto', 'event', 'research', 'schedule', 'tutor')),
  goal_text text not null,
  status text not null default 'planned' check (status in ('planned', 'running', 'awaiting_approval', 'completed', 'failed')),
  replan_count int not null default 0,
  summary_json jsonb,
  parent_run_id uuid references public.task_runs(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.task_steps (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.task_runs(id) on delete cascade,
  step_order int not null,
  title text not null,
  description text not null,
  tool_name text not null,
  tool_args jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'running', 'done', 'failed', 'skipped')),
  requires_approval boolean not null default false,
  result_json jsonb,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.trace_events (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.task_runs(id) on delete cascade,
  step_id uuid references public.task_steps(id) on delete set null,
  event_type text not null check (
    event_type in (
      'plan',
      'plan_edited',
      'tool_call',
      'observation',
      'replan',
      'approval_requested',
      'approval_resolved',
      'summary',
      'error'
    )
  ),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  run_id uuid references public.task_runs(id) on delete set null,
  item_type text not null check (item_type in ('schedule_block', 'report', 'event_plan', 'email_outbox')),
  title text not null,
  start_time timestamptz,
  end_time timestamptz,
  content_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_password_resets_user_created on public.password_resets(user_id, created_at desc);
create index if not exists idx_task_runs_user_created on public.task_runs(user_id, created_at desc);
create index if not exists idx_task_steps_run_order on public.task_steps(run_id, step_order);
create index if not exists idx_trace_events_run_created on public.trace_events(run_id, created_at asc);
create index if not exists idx_saved_items_user_type on public.saved_items(user_id, item_type, created_at desc);
