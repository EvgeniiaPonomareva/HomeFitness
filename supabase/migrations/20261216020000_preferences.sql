create table homefitness_private.preferences (
 owner_id text primary key references homefitness_private.accounts on delete cascade,
 settings jsonb not null check(jsonb_typeof(settings)='object'),
 revision uuid not null default gen_random_uuid()
);
alter table homefitness_private.preferences enable row level security;
revoke all on homefitness_private.preferences from public, anon, authenticated;
grant select,insert,update on homefitness_private.preferences to authenticated;
create policy own_preferences on homefitness_private.preferences to authenticated
 using(owner_id=(select current_setting('homefitness.owner',true)))
 with check(owner_id=(select current_setting('homefitness.owner',true)));
