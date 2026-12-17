create table homefitness_private.exercise_programs (
 owner_id text references homefitness_private.accounts on delete cascade,
 exercise smallint check(exercise between 0 and 79),
 program jsonb not null check(jsonb_typeof(program)='object'),
 primary key(owner_id,exercise)
);
alter table homefitness_private.exercise_programs enable row level security;
revoke all on homefitness_private.exercise_programs from public, anon, authenticated;
grant select,insert,update on homefitness_private.exercise_programs to authenticated;
create policy own_programs on homefitness_private.exercise_programs to authenticated
 using(owner_id=(select current_setting('homefitness.owner',true)))
 with check(owner_id=(select current_setting('homefitness.owner',true)));
