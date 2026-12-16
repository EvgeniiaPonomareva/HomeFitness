import { PGlite } from "@electric-sql/pglite";
import { it, expect } from "vitest";
import migration from "../../supabase/migrations/20260101000000_homefitness.sql?raw";

it("разделяет данные двух пользователей и запрещает гостевой доступ", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
 create role authenticated;
 create role anon;
 create schema auth;
 create table auth.users(id uuid primary key);
 insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.uid')::uuid $$;
 grant usage on schema auth to authenticated;`);
    await db.exec(migration);
    const identity = (n: number) =>
      db.exec(
        "set role authenticated; set app.uid='00000000-0000-0000-0000-00000000000" +
          n +
          "'",
      );
    const insert =
      "insert into daily_workouts(day,plan) values ('2026-01-01','{\"date\":\"2026-01-01\"}')";
    await identity(1);
    await db.exec(insert);
    await db.exec(
      "insert into fitness_profiles default values; insert into workout_sessions(plan,elapsed_seconds) values ('{}',1); insert into exercise_progress(exercise_id,settings) values ('test','{}')",
    );
    await expect(
      db.exec(
        "update daily_workouts set user_id='00000000-0000-0000-0000-000000000002'",
      ),
    ).rejects.toThrow(/row-level security/);
    await identity(2);
    for (const table of [
      "daily_workouts",
      "fitness_profiles",
      "workout_sessions",
      "exercise_progress",
    ]) {
      expect((await db.query("select * from " + table)).rows).toHaveLength(0);
      expect((await db.query("delete from " + table)).affectedRows).toBe(0);
    }
    await db.exec(insert);
    await db.exec("set role anon");
    await expect(db.exec("select * from daily_workouts")).rejects.toThrow(
      /permission denied/,
    );
  } finally {
    await db.close();
  }
}, 30000);
