import { it, expect } from "vitest";
import { activity, searchExercises } from "./sections";
it("combines search, stage, equipment and muscle filters", () => {
  expect(searchExercises("", "", "", "")).toHaveLength(87);
  expect(
    searchExercises("  ТЯГА ", "Силовой блок", "Гантели", "Спина").map(
      (ex) => ex.name,
    ),
  ).toContain("Тяга гантелей в наклоне");
  expect(searchExercises("птица", "", "Без инвентаря", "")).toHaveLength(0);
  expect(searchExercises("птица", "", "Коврик", "Кор")).toHaveLength(1);
});
it("does not count ratings as completed workouts", () => {
  const results = {
    "2026-03-01": { done: 2, total: 2, seconds: 60 },
    "2026-03-03": { done: 1, total: 2, seconds: 40 },
  };
  expect(
    activity(results, { "2026-03-02": 1, "2026-03-03": -1 }, "2026-03-03"),
  ).toEqual({
    days: ["2026-03-03", "2026-03-02", "2026-03-01"],
    step: 1,
    full: 1,
    partial: 1,
  });
});
