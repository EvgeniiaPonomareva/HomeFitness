import { openDB } from "idb";
import {
  generate,
  loadWorkout,
  validPlan,
  type DailyWorkout,
} from "../domain/workout";

export function connect() {
  return openDB("HomeFitness", 1, {
    upgrade(db) {
      db.createObjectStore("plans");
    },
  });
}
export async function readPlan(owner: string, date: string) {
  try {
    const db = await connect();
    try {
      const plan = await db.get("plans", owner);
      if (validPlan(plan, date)) return plan;
    } finally {
      db.close();
    }
  } catch {
    /* Fall back to the legacy guest plan or an in-memory account plan. */
  }
  return owner === "guest" ? loadWorkout(date) : generate(date);
}
export async function writePlan(owner: string, plan: DailyWorkout) {
  try {
    const db = await connect();
    try {
      await db.put("plans", plan, owner);
    } finally {
      db.close();
    }
  } catch {
    if (owner !== "guest") return false;
    try {
      localStorage.setItem("workout", JSON.stringify(plan));
    } catch {
      return false;
    }
  }
  return true;
}

export type Snapshot = {
  plan: DailyWorkout;
  revision?: string;
  dirty: boolean;
};
export async function snapshot(owner: string, date: string): Promise<Snapshot> {
  try {
    const db = await connect();
    try {
      const cached = await db.get("plans", "sync:" + owner);
      if (validPlan(cached?.plan, date)) return cached;
    } finally {
      db.close();
    }
  } catch {
    /* Use the legacy plan when available. */
  }
  return { plan: await readPlan(owner, date), dirty: false };
}
export async function cache(owner: string, value: Snapshot) {
  const db = await connect();
  try {
    await db.put("plans", value, "sync:" + owner);
  } finally {
    db.close();
  }
}
