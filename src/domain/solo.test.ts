import { it, expect } from "vitest";
import { validProgram, latest } from "./solo";
import { prescription, adjust, dose } from "./coaching";
import { initial as defaults, choices } from "./profile";
import { generate, validPlan, catalog } from "./workout";
const profile = { ...defaults, level: "Средний" };
const initial = { sets: 3, reps: 10, rest: 60, base: 10 };
it("различает нагрузку для разных движений и уровней", () => {
  expect(prescription(catalog[10], profile).target).toEqual(initial);
  expect(prescription(catalog[80], profile).target).toMatchObject({
    sets: 3,
    reps: 6,
    rest: 90,
  });
  expect(
    prescription(catalog[80], { ...profile, level: "Начальный" }).target,
  ).toMatchObject({ sets: 2, reps: 2 });
  expect(dose(prescription(catalog[68], profile))).toBe("15 сек");
  expect(dose(prescription(catalog[50], profile))).toContain("на сторону");
});
it("прибавляет повторы, затем перераспределяет нагрузку между подходами", () => {
  let plan = prescription(catalog[10], profile);
  for (const [sets, reps] of [
    [3, 11],
    [3, 12],
    [4, 10],
  ]) {
    plan.target = adjust(plan, [12, 12, 12], 1);
    expect(plan.target).toMatchObject({ sets, reps });
  }
});
it("не повышает цель после пропущенного или неполного подхода", () => {
  const p = prescription(catalog[10], profile);
  for (const actual of [[10], [10, 10, 9]])
    expect(adjust(p, actual, 1)).toEqual(initial);
  expect(adjust(p, [8], -1)).toMatchObject({ reps: 8, rest: 75 });
  expect(adjust(p, [8], 0)).toEqual(initial);
});
it("ограничивает старые ручные настройки и последовательные изменения", () => {
  for (const level of choices.level)
    for (const ex of catalog) {
      const p = prescription(
        ex,
        { ...profile, level },
        { sets: 10, reps: 100, rest: 0, base: 100, version: 1, actual: [100] },
      );
      expect(p.target.sets).toBeLessThanOrEqual(p.maxSets);
      expect(p.target.reps).toBeLessThanOrEqual(p.ceiling);
      expect(p.target.rest).toBeGreaterThanOrEqual(p.rest);
      for (const rating of [-1, 1] as const)
        for (let i = 0; i < 36; i++) {
          const actual = Array(p.target.sets).fill(p.target.reps);
          p.target = adjust(p, actual, rating);
          if (
            !validProgram({ ...p.target, actual, version: i + 1 }) ||
            p.target.reps > p.ceiling ||
            p.target.sets > p.maxSets ||
            p.target.reps < p.minimum
          )
            throw Error(ex.name);
        }
    }
});
it("изолирует результаты и отклоняет некорректные данные", () => {
  const p = { ...initial, actual: [10, 9], version: 2 };
  expect(latest({ 1: p }, { 1: { ...p, version: 1 }, 2: p })).toEqual({
    1: p,
    2: p,
  });
  for (const x of [
    { rest: -1 },
    { actual: [] },
    { actual: [0] },
    { sets: 11 },
    { version: 0 },
    { email: "x" },
  ])
    expect(validProgram({ ...p, ...x })).toBe(false);
});
it("разрешает отдельный блок только в плеере", () => {
  const day = "2026-01-14";
  for (const block of generate(day).blocks) {
    const single = { date: day, blocks: [block] };
    expect(validPlan(single, day, true)).toBe(true);
    expect(validPlan(single, day)).toBe(false);
  }
});
