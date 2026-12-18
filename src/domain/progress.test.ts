import { it, expect } from "vitest";
import {
  loadStep,
  prescribe,
  target,
  canRate,
  nextWeight,
  type Ratings,
} from "./progress";
import { generate, catalog } from "./workout";
import { sequence } from "./timer";
it("changes only after feedback and only on a later day", () => {
  const ratings: Ratings = {
    "2026-03-01": 1,
    "2026-03-02": 0,
    "2026-03-04": -1,
  };
  expect(loadStep({}, "2030-01-01")).toBe(0);
  expect(loadStep(ratings, "2026-03-01")).toBe(0);
  expect(loadStep(ratings, "2026-03-04")).toBe(1);
  expect(loadStep(ratings, "2030-01-01")).toBe(0);
});
it("caps changes and responds to the next opposite rating", () => {
  const history: Ratings = {};
  for (let i = 1; i <= 8; i++) history["2026-02-0" + i] = 1;
  expect(loadStep(history, "2026-03-01")).toBe(4);
  expect(loadStep({ ...history, "2026-02-09": -1 }, "2026-03-01")).toBe(3);
  expect(loadStep({ a: -1, b: -1, c: -1 }, "z")).toBe(-2);
});
it("allows easy feedback after partial completion", () => {
  expect(canRate(1, 3, 4)).toBe(true);
  expect(canRate(-1, 3, 4)).toBe(true);
  expect(canRate(1, 4, 4)).toBe(true);
  expect(canRate(0, 0, 4)).toBe(false);
});
it("preserves time, pauses, and original plan", () => {
  const plan = generate("2026-03-01");
  const phases = (p: typeof plan) =>
    sequence(
      p.blocks.flatMap((b) => b.exercises),
      30,
    );
  expect(phases(prescribe(plan, 3)).filter((p) => p.manual)).toHaveLength(4);
  expect(plan.blocks[2].exercises[0].hint).toBeUndefined();
  for (const ex of prescribe(plan, 1).blocks[2].exercises)
    expect(ex.reps).toBe(ex.name === "Выпады назад" ? 12 : 13);
  expect(
    target(
      catalog.find((e) => e.name === "Планка на предплечьях")!,
      1,
    ),
  ).toContain("10 с");
  expect(
    target(
      catalog.find((e) => e.name === "Отведение ноги назад")!,
      0,
    ),
  ).toContain("6 повт. на сторону");
});
it("avoids large weight jumps and only uses available weights", () => {
  expect(nextWeight([1, 2.5], 4)).toBe(1);
  expect(nextWeight([1, 1.25], 2)).toBe(1);
  expect(nextWeight([1.25, 1], 3)).toBe(1.25);
});
import { repLabel } from "./moves";
import { repetitions } from "./progress";
it.each([13, 46, 66, 69, 70])(
  "splits alternating movement %i evenly without doubling previous totals",
  (id) => {
    const ex = { ...catalog[id], seconds: 45 };
    expect(repetitions(ex, 0)).toBe(8);
    expect(repLabel(ex.name, 9)).toBe("4 повт. на каждую сторону");
    expect(repLabel(ex.name, 10)).toBe("5 повт. на каждую сторону");
  },
);
it("keeps existing one-side and ordinary counts", () => {
  expect(repLabel(catalog[50].name, 5)).toBe("5 повт. на каждую сторону");
  expect(repLabel("Приседания", 9)).toBe("9 повт.");
});
