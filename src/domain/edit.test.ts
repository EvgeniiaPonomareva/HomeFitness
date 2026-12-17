import { it, expect } from "vitest";
import { append, move } from "./edit";
import { catalog, validPlan, type DailyWorkout } from "./workout";
import { sequence } from "./timer";

const plan: DailyWorkout = {
  date: "2026-01-02",
  blocks: [{ stage: "Силовой блок", exercises: [] }],
};
it("moves just the chosen set and keeps its dose in playback", () => {
  const a = { ...catalog[10], reps: 7 };
  const b = { ...catalog[10], reps: 11 };
  const list = [a, catalog[11], b];
  const next = move(list, 2, 0);
  expect(next).toEqual([b, a, catalog[11]]);
  expect(list[0]).toBe(a);
  expect(move(list, 0, -1)).toBe(list);
  expect(sequence(next)[1].manual).toBe(true);
});
it("appends after manual ordering without changing the source", () => {
  const first = append(plan, 0, catalog[11], 0);
  const next = append(first, 0, catalog[10], 0);
  expect(first.blocks[0].exercises).toHaveLength(1);
  expect(next.blocks[0].exercises.map((x) => x.name)).toEqual([
    catalog[11].name,
    catalog[10].name,
  ]);
  expect(next.blocks[0].exercises[1].reps).toBeGreaterThan(0);
});
it("restores a custom warmup and keeps the daily draw strict", () => {
  const warm = append(
    { ...plan, blocks: [{ stage: "Разминка", exercises: [] }] },
    0,
    catalog[5],
    0,
  );
  expect(warm.blocks[0].exercises[0].seconds).toBe(30);
  expect(validPlan(warm, plan.date, true)).toBe(true);
  expect(validPlan(warm, plan.date)).toBe(false);
});
