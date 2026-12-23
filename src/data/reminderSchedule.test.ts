import { PGlite } from "@electric-sql/pglite";
import { it, expect } from "vitest";
import migration from "../../supabase/migrations/20261220000000_independent_reminders.sql?raw";
it("отправляет отдельные напоминания без расписания и не повторяет их", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
 create schema homefitness_private;
 set search_path=homefitness_private;
 create table preferences(owner_id text,settings jsonb);
 create table calendar(owner_id text,day date,done int,total int);
 create table reminders(endpoint text,owner_id text,zone text default 'Europe/Moscow',times text[] default '{}',days text[] default '{Пн}',completed date,last_slot timestamp);
 `);
    await db.exec(
      migration.replace("now()", "timestamptz '2026-12-16 07:00:00+00'"),
    );
    await db.exec(`insert into reminders(endpoint,last_activity,return_enabled,progress_pending) values
 ('break','2026-12-14',true,false), ('early','2026-12-15',true,false),
 ('progress','2026-12-15',false,true),('off','2026-12-14',false,false),
 ('late','2026-12-10',true,false),('trained','2026-12-14',true,false);
 update reminders set owner_id='user' where endpoint='trained';
 insert into calendar values ('user','2026-12-15',1,5);
 insert into reminders(endpoint,times,days) values('regular','{10:00}','{Ср}');`);
    const due = async () =>
      (
        await db.query<{ endpoint: string }>(
          "select endpoint from due_reminders order by endpoint",
        )
      ).rows.map((r) => r.endpoint);
    expect(await due()).toEqual(["break", "late", "progress", "regular"]);
    await db.exec("update reminders set last_slot='2026-12-16 10:00'");
    expect(await due()).toEqual([]);
    await db.exec(
      "update reminders set last_slot='2026-12-12 10:00' where endpoint='late'",
    );
    expect(await due()).toEqual([]);
  } finally {
    await db.close();
  }
}, 30000);
