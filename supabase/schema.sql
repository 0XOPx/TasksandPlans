grant usage on schema public to authenticated;

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  due_date date,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  start_date date,
  end_date date,
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plans_date_order check (start_date is null or end_date is null or end_date >= start_date)
);

create index if not exists tasks_user_created_idx on public.tasks(user_id, created_at desc);
create index if not exists plans_user_start_idx on public.plans(user_id, start_date);

alter table public.tasks enable row level security;
alter table public.plans enable row level security;

drop policy if exists "Users can view their own tasks" on public.tasks;
create policy "Users can view their own tasks" on public.tasks for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own tasks" on public.tasks;
create policy "Users can create their own tasks" on public.tasks for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own tasks" on public.tasks;
create policy "Users can update their own tasks" on public.tasks for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own tasks" on public.tasks;
create policy "Users can delete their own tasks" on public.tasks for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users can view their own plans" on public.plans;
create policy "Users can view their own plans" on public.plans for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own plans" on public.plans;
create policy "Users can create their own plans" on public.plans for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own plans" on public.plans;
create policy "Users can update their own plans" on public.plans for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own plans" on public.plans;
create policy "Users can delete their own plans" on public.plans for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.plans to authenticated;
