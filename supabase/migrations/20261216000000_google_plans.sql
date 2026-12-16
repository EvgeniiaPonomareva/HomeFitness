create schema homefitness_private;
revoke all on schema homefitness_private from public, anon, authenticated;
create table homefitness_private.config (
  singleton boolean primary key default true check(singleton),
  signing_key text not null default (gen_random_uuid()::text || gen_random_uuid()::text)
);
insert into homefitness_private.config default values;
revoke all on homefitness_private.config from public, anon, authenticated;

-- One current plan per pseudonym. Only numeric exercise IDs, no profile fields.
create table homefitness_private.plans (
  owner_id text primary key check(owner_id ~ '^[a-f0-9]{64}$'),
  day date not null,
  moves smallint[] not null check(cardinality(moves)=16 and 0 <= all(moves) and 20 > all(moves)),
  revision uuid not null default gen_random_uuid()
);
alter table homefitness_private.plans enable row level security;
revoke all on homefitness_private.plans from public, anon, authenticated;
grant usage on schema homefitness_private to authenticated;
grant select,insert,update on homefitness_private.plans to authenticated;
create policy own_plan on homefitness_private.plans to authenticated
  using(owner_id = (select current_setting('homefitness.owner',true)))
  with check(owner_id = (select current_setting('homefitness.owner',true)));
