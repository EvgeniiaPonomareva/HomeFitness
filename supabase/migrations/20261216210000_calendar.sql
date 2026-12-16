create table homefitness_private.calendar (
 owner_id text references homefitness_private.accounts on delete cascade,
 day date not null,
 done integer not null check(done>0 and done<=total),
 total integer not null check(total between 1 and 400),
 seconds integer not null check(seconds between 0 and 86400),
 primary key(owner_id,day)
);
alter table homefitness_private.calendar enable row level security;
revoke all on homefitness_private.calendar from public, anon, authenticated;
grant select,insert,update on homefitness_private.calendar to authenticated;
create policy own_calendar on homefitness_private.calendar to authenticated
 using(owner_id=(select current_setting('homefitness.owner',true)))
 with check(owner_id=(select current_setting('homefitness.owner',true)));
