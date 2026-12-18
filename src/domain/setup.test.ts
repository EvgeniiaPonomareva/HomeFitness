import { it, expect } from "vitest";
import { fresh, answerError, path, blockMinutes } from "./setup";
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
it("shows whole minutes including preparation and variable cooldown", () => {
  expect(blockMinutes([300, 1195, 300], 30)).toEqual([5, 20, 5]);
  expect(blockMinutes([300, 175, 120], 10)).toEqual([5, 3, 2]);
  expect(blockMinutes([300, 705, 190], 20)).toEqual([5, 12, 3]);
});
it("starts reset with a blank format choice and leaves notification settings alone", () => {
  for (const solo of [true, false]) {
    const steps = path(solo, true);
    expect(steps[0]).toBe("format");
    expect(steps.at(-1)).toBe("preview");
    expect(steps).not.toContain("alerts");
    expect(steps.includes("exercise")).toBe(solo);
  }
});
