import { createClient } from "@supabase/supabase-js";
import { validPlan, type DailyWorkout } from "../domain/workout";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const cloud =
  url && key?.startsWith("sb_publishable_")
    ? createClient(url, key, { auth: { storageKey: "homefitness-auth" } })
    : null;

export async function upload(owner: string, plan: DailyWorkout) {
  if (!cloud) throw Error();
  const { error } = await cloud
    .from("daily_workouts")
    .upsert(
      { user_id: owner, day: plan.date, plan },
      { onConflict: "user_id,day" },
    );
  if (error) throw error;
}
export async function download(owner: string, date: string) {
  if (!cloud) throw Error();
  const { data, error } = await cloud
    .from("daily_workouts")
    .select("plan")
    .eq("user_id", owner)
    .eq("day", date)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  if (!validPlan(data.plan, date)) throw Error();
  return data.plan;
}
