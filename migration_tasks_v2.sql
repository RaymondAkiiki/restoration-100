-- ============================================================
-- Migration v2: Extend public.tasks for To-Do Tracking,
-- Archiving (completed_at), Delegation & Repeating Issues
-- Run this in your Supabase SQL Editor
-- ============================================================

alter table public.tasks
  add column if not exists completed_at timestamptz default null,
  add column if not exists delegate_to text not null default '',
  add column if not exists is_repeating boolean not null default false;

create index if not exists idx_tasks_created_at on public.tasks (created_at desc);
create index if not exists idx_tasks_status on public.tasks (status);

notify pgrst, 'reload schema';
