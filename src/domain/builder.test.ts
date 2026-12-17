import { it, expect } from "vitest";
import { workTime, distribute } from "./builder";
import { generate, validPlan, catalog } from "./workout";
import { searchExercises } from "./sections";
it("preserves exact duration and validates limits", () => {
  const list = catalog.slice(0, 3);
  expect(workTime(distribute(list, 101)!)).toBe(101);
  expect(distribute(list, 361)).toBeNull();
  expect(distribute([], 0)).toBeNull();
});
it("restores selected blocks without accepting partial daily draws", () => {
  const plan = generate("2026-03-01");
  plan.blocks.splice(1, 1);
  expect(validPlan(plan, plan.date, true)).toBe(true);
  expect(validPlan(plan, plan.date)).toBe(false);
  plan.blocks.reverse();
  expect(validPlan(plan, plan.date, true)).toBe(false);
});
it("finds pushups in alphabetical order without changing IDs", () => {
  expect(
    searchExercises("ОТЖИМАНИЯ ОТ", "Силовой блок", "", "").map((e) => e.name),
  ).toEqual(["Отжимания от опоры", "Отжимания от пола", "Отжимания от стены"]);
  expect(searchExercises("отжимания", "", "", "")).toHaveLength(6);
  expect(catalog[80].name).toBe("Отжимания от пола");
});
