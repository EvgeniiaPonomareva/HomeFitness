import type { DailyWorkout } from "../domain/workout";
import { connect } from "./plans";

type Entry = { date: string; names: string[] };
export async function previousStrength(owner: string, date: string) {
  const db = await connect();
  try {
    const entries: Entry[] = (await db.get("plans", "strength:" + owner)) ?? [];
    return {
      previous: entries.find((e) => e.date < date)?.names ?? [],
      today: entries.find((e) => e.date === date)?.names,
    };
  } finally {
    db.close();
  }
}

// Keep the prior training day as well, so reopening today's plan is stable.
export async function recordStrength(owner: string, plan: DailyWorkout) {
  const names = plan.blocks
    .find((b) => b.stage === "Силовой блок")
    ?.exercises.map((e) => e.name);
  if (!names?.length) return;
  const db = await connect();
  try {
    const key = "strength:" + owner;
    const tx = db.transaction("plans", "readwrite");
    const entries: Entry[] = (await tx.store.get(key)) ?? [];
    const next = [
      { date: plan.date, names: [...new Set(names)] },
      ...entries.filter((e) => e.date !== plan.date),
    ];
    await tx.store.put(
      next.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2),
      key,
    );
    await tx.done;
  } finally {
    db.close();
  }
}
