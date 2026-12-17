create extension if not exists pg_cron;
create extension if not exists pg_net;
create table homefitness_private.push_keys (
 singleton boolean primary key default true check(singleton),
 public_key text not null, secret_id uuid not null
);
create table homefitness_private.reminders (
 endpoint text primary key,
 owner_id text references homefitness_private.accounts on delete cascade,
 device text not null,
 zone text not null,
 times text[] not null,
 days text[] not null,
 completed date,
 last_slot timestamp
);
create index reminders_owner on homefitness_private.reminders(owner_id);
alter table homefitness_private.push_keys enable row level security;
alter table homefitness_private.reminders enable row level security;
revoke all on homefitness_private.push_keys,homefitness_private.reminders from public,anon,authenticated;

-- Only the server accesses endpoints. Use the latest account schedule, or guest weekdays.
create view homefitness_private.due_reminders with (security_invoker=true) as
 select r.endpoint, t.slot
 from homefitness_private.reminders r
 left join homefitness_private.preferences p using(owner_id)
 cross join lateral (select date_trunc('minute',now() at time zone r.zone) as slot) t
 where to_char(t.slot,'HH24:MI')=any(r.times)
 and (r.last_slot is null or r.last_slot<t.slot)
 and coalesce(p.settings->'days',to_jsonb(r.days)) ? (array['Пн','Вт','Ср','Чт','Пт','Сб','Вс'])[extract(isodow from t.slot)::int]
 and r.completed is distinct from t.slot::date
 and not exists(select 1 from homefitness_private.calendar c where c.owner_id=r.owner_id and c.day=t.slot::date and c.done=c.total);
revoke all on homefitness_private.due_reminders from public,anon,authenticated;

-- One-use dispatch tickets keep credentials out of cron commands and HTTP logs.
create table homefitness_private.push_tickets(id uuid primary key default gen_random_uuid(),expires timestamptz not null default now()+interval '60 seconds');
alter table homefitness_private.push_tickets enable row level security;
revoke all on homefitness_private.push_tickets from public,anon,authenticated;
create function homefitness_private.dispatch_reminders() returns void language plpgsql set search_path='' as $$
declare ticket uuid;
begin
 delete from homefitness_private.push_tickets where expires<=now();
 if exists(select from homefitness_private.due_reminders) then
  insert into homefitness_private.push_tickets default values returning id into ticket;
  perform net.http_post(url:='https://wpecxkedwjhwfnzvyayi.supabase.co/functions/v1/fitness-account',
    headers:='{"Content-Type":"application/json","Origin":"https://evgeniiaponomareva.github.io"}'::jsonb,
    body:=jsonb_build_object('action','dispatch','ticket',ticket),timeout_milliseconds:=30000);
 end if;
end $$;
revoke all on function homefitness_private.dispatch_reminders() from public,anon,authenticated;
select cron.schedule('homefitness-reminders','* * * * *','select homefitness_private.dispatch_reminders()');
