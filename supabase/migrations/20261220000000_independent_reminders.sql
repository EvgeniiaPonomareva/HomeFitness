-- Existing subscriptions keep their schedule until the device syncs its preferences.
alter table homefitness_private.reminders
 add column last_activity date,
 add column return_enabled boolean not null default false,
 add column progress_pending boolean not null default false;

create or replace view homefitness_private.due_reminders with (security_invoker=true) as
select r.endpoint, t.slot
from homefitness_private.reminders r
left join homefitness_private.preferences p using(owner_id)
cross join lateral (select date_trunc('minute',now() at time zone r.zone) as slot) t
cross join lateral (
 select greatest(r.last_activity,r.completed,
   (select max(c.day) from homefitness_private.calendar c
    where c.owner_id=r.owner_id and c.done>0 and c.day<=t.slot::date)) as activity
) a
where (r.last_slot is null or r.last_slot<t.slot)
 and r.completed is distinct from t.slot::date
 and not exists(select 1 from homefitness_private.calendar c where c.owner_id=r.owner_id and c.day=t.slot::date and c.done=c.total)
 and (
   (to_char(t.slot,'HH24:MI')=any(r.times)
    and coalesce(p.settings->'days',to_jsonb(r.days)) ? (array['Пн','Вт','Ср','Чт','Пт','Сб','Вс'])[extract(isodow from t.slot)::int])
   or (
     t.slot::time=time '10:00'
     and r.last_slot::date is distinct from t.slot::date
     and ((r.return_enabled and t.slot::date>=a.activity+2
          and (r.last_slot is null or r.last_slot::date<a.activity+2))
       or (r.progress_pending and t.slot::date=a.activity+1))
   )
 );
