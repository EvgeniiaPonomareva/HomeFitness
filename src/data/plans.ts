import { openDB } from "idb";
import {
  generate,
  loadWorkout,
  validPlan,
  type DailyWorkout,
} from "../domain/workout";

function connect() {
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
