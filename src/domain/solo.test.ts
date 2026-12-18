import { it, expect } from "vitest";
import { validProgram, latest } from "./solo";
import { assess, prescription, adjust, dose } from "./coaching";
import { initial as defaults, choices } from "./profile";
import { generate, validPlan, catalog } from "./workout";
const profile = { ...defaults, level: "Средний" };
const initial = { sets: 3, reps: 10, rest: 60, base: 10 };
function calibrated(id: number, maximum: number) {
  const start = prescription(catalog[id], profile);
  const result = assess(start, maximum, 0);
  expect(validProgram(result)).toBe(true);
  return prescription(catalog[id], profile, result);
}
it("число подходов и повторы зависят от первого результата", () => {
  expect(calibrated(80, 3).target).toMatchObject({ sets: 1, reps: 2 });
  expect(calibrated(80, 10).target).toMatchObject({
    sets: 2,
    reps: 7,
    rest: 90,
  });
  expect(calibrated(80, 16).target).toMatchObject({ sets: 3, reps: 12 });
  expect(calibrated(68, 60).target).toMatchObject({ sets: 3, reps: 45 });
  expect(dose(calibrated(68, 60))).toBe("45 сек");
  expect(dose(calibrated(50, 10))).toContain("на сторону");
});
it("не принимает старую ручную цель за пробный результат", () => {
  const p = prescription(catalog[10], profile, {
    ...initial,
    actual: [10],
    version: 5,
  });
  expect(p.maximum).toBeUndefined();
  expect(assess(p, 20, 5).version).toBe(6);
  for (const x of [0, -1, 1.5, NaN, Infinity, 3601])
    expect(() => assess(p, x, 5)).toThrow();
  expect(validProgram({ ...initial, maximum: 0, version: 1, actual: [] })).toBe(
    false,
  );
});
it("добавляет подход после лёгкой полной тренировки и распределяет нагрузку", () => {
  const plan = calibrated(80, 10);
  expect(adjust(plan, [7, 7], 1)).toMatchObject({ sets: 3, reps: 5 });
  expect(adjust(plan, [7], 1)).toEqual(plan.target);
  expect(adjust(plan, [7, 6], 1)).toEqual(plan.target);
  expect(adjust(plan, [7, 7], 0)).toEqual(plan.target);
  expect(adjust(plan, [7], -1)).toMatchObject({ reps: 5, rest: 105 });
});
it("сохраняет результат и границы нагрузки после многих занятий", () => {
  for (const level of choices.level)
    for (const ex of catalog) {
      const settings = { ...profile, level };
      const p = prescription(
        ex,
        settings,
        assess(prescription(ex, settings), 20, 0),
      );
      for (const rating of [-1, 1] as const)
        for (let i = 0; i < 36; i++) {
          const actual = Array(p.target.sets).fill(p.target.reps);
          p.target = adjust(p, actual, rating);
          if (
            !validProgram({
              ...p.target,
              actual,
              version: i + 2,
              maximum: p.maximum,
            }) ||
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

it("75% сохраняются при повторном открытии и новом тесте", () => {
  const old = calibrated(68, 10);
  const update = assess(old, 180, 4);
  expect(validProgram(update)).toBe(true);
  expect(prescription(catalog[68], profile, update).target.reps).toBe(135);
  expect(calibrated(80, 1).target.reps).toBe(1);
  expect(calibrated(10, 40).target.reps).toBe(30);
});
it("uses the combined test result for alternating reps", () => {
  const goal = calibrated(69, 12);
  expect(goal.target.reps).toBe(8);
  expect(dose(goal)).toBe("4 повт. на каждую сторону");
});
