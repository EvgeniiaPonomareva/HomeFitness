create table homefitness_private.workout_feedback (
 owner_id text references homefitness_private.accounts on delete cascade,
 day date not null,
 rating smallint not null check(rating between -1 and 1),
 primary key(owner_id, day)
);
alter table homefitness_private.workout_feedback enable row level security;
revoke all on homefitness_private.workout_feedback from public, anon, authenticated;
grant select,insert on homefitness_private.workout_feedback to authenticated;
create policy own_feedback on homefitness_private.workout_feedback to authenticated
 using(owner_id=(select current_setting('homefitness.owner',true)))
 with check(owner_id=(select current_setting('homefitness.owner',true)));
