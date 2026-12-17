import { it, expect } from "vitest";
import { initial, nextTarget, validProgram, latest } from "./solo";
import { generate, validPlan } from "./workout";
it("прибавляет повторы, затем подход", () => {
  let t = initial;
  for (const [sets, reps] of [
    [3, 11],
    [3, 12],
    [4, 10],
  ]) {
    t = nextTarget(t, [12, 12, 12], 1);
    expect(t).toMatchObject({ sets, reps });
  }
});
it("не повышает цель после пропущенного или неполного подхода", () => {
  for (const actual of [[10], [10, 10, 9]])
    expect(nextTarget(initial, actual, 1)).toEqual(initial);
  expect(nextTarget(initial, [8], -1).reps).toBe(9);
  expect(nextTarget(initial, [8], 0)).toEqual(initial);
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
