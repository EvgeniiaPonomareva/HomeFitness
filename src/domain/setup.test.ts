import { it, expect } from "vitest";
import { fresh, answerError, path } from "./setup";
import { initial } from "./profile";

it("keeps duration and focus in full mode only", () => {
  expect(path(false)).toContain("minutes");
  expect(path(false)).toContain("focus");
  expect(path(false)).not.toContain("exercise");
  expect(path(true)).toContain("exercise");
  expect(path(true)).not.toContain("focus");
  expect(path(true)).not.toContain("minutes");
});
it("requires goals, level and days, allows no equipment", () => {
  for (const step of ["goals", "level", "days"] as const)
    expect(answerError({ ...fresh, step })).toBeTruthy();
  expect(answerError({ ...fresh, step: "gear" })).toBe("");
  expect(
    answerError({
      ...fresh,
      step: "gear",
      answers: { ...initial, gear: ["Гантели"] },
    }),
  ).toBeTruthy();
});
it("checks solo selection against changed restrictions", () => {
  const answers = {
    ...initial,
    soloId: 10,
    goals: ["Укрепить мышцы"],
    days: ["Пн"],
    level: "Базовый",
  };
  const draft = { ...fresh, solo: true, answers, step: "preview" as const };
  expect(answerError(draft)).toBe("");
  expect(
    answerError({
      ...draft,
      answers: { ...answers, limits: ["Без глубоких приседаний"] },
    }),
  ).toBeTruthy();
  expect(
    answerError({ ...draft, answers: { ...answers, soloId: null } }),
  ).toBeTruthy();
});
