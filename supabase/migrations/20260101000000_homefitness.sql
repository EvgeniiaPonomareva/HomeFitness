begin;
create table public.fitness_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text check (length(display_name) <= 80),
  preferences jsonb not null default '{}' check (jsonb_typeof(preferences) = 'object')
);
create table public.daily_workouts (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and plan ? 'date' and plan->>'date' = to_char(day, 'YYYY-MM-DD')),
  primary key(user_id, day)
);
create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  finished_at timestamptz not null default now(),
  plan jsonb not null check (jsonb_typeof(plan) = 'object'),
  elapsed_seconds integer not null check (elapsed_seconds >= 0),
  feedback text check (feedback in ('easy','comfortable','challenging','hard','pain'))
);
create index sessions_by_owner on public.workout_sessions(user_id, finished_at desc);
create table public.exercise_progress (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exercise_id text not null,
  settings jsonb not null check (jsonb_typeof(settings) = 'object'),
  primary key(user_id, exercise_id)
);
do $$
declare t text;
begin
  foreach t in array array['fitness_profiles','daily_workouts','workout_sessions','exercise_progress'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy own_rows on public.%I for all to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
commit;
