create table homefitness_private.accounts (
  owner_id text primary key check(owner_id ~ '^[0-9a-f]{64}$'),
  login text unique not null,
  salt text not null,
  verifier text not null,
  recovery_hash text not null
);
create table homefitness_private.sessions (
  token_hash text primary key,
  owner_id text not null references homefitness_private.accounts on delete cascade,
  expires_at timestamptz not null
);
create index sessions_account on homefitness_private.sessions(owner_id);
create index sessions_expiry on homefitness_private.sessions(expires_at);
create table homefitness_private.limits (
  bucket text primary key,
  attempts int not null,
  expires_at timestamptz not null
);
create index limits_expiry on homefitness_private.limits(expires_at);
alter table homefitness_private.accounts enable row level security;
alter table homefitness_private.sessions enable row level security;
alter table homefitness_private.limits enable row level security;
revoke all on homefitness_private.accounts,homefitness_private.sessions,homefitness_private.limits from public,anon,authenticated;
