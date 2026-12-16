import { it, expect } from "vitest";
import { catalog, generate, duration, stages } from "./workout";
const date = "2026-03-15";
it("сохраняет дату и порядок блоков", () => {
  const plan = generate(date);
  expect(plan.date).toBe(date);
  expect(plan.blocks.map((b) => b.stage)).toEqual(stages);
});
it.each([0, 0.5, 0.99999])(
  "выбирает разные упражнения нужного этапа при random=%s",
  (value) => {
    const original = structuredClone(catalog);
    const plan = generate(date, undefined, () => value);
    for (const block of plan.blocks) {
      expect(block.exercises).toHaveLength(4);
      expect(block.exercises.every((ex) => ex.stage === block.stage)).toBe(
        true,
      );
    }
    expect(
      new Set(plan.blocks.flatMap((b) => b.exercises.map((ex) => ex.name)))
        .size,
    ).toBe(16);
    expect(plan.blocks.map((b) => duration(b.exercises))).toEqual([3, 4, 4, 3]);
    expect(catalog).toEqual(original);
  },
);
it("обновляет каждый блок даже при повторении случайной последовательности", () => {
  const old = generate(date, undefined, () => 0);
  const next = generate(date, old, () => 0);
  next.blocks.forEach((b, i) =>
    expect(
      b.exercises.some((ex) => !old.blocks[i].exercises.includes(ex)),
    ).toBe(true),
  );
});

it("у каждого упражнения есть своя фотография и инструкция", async () => {
  const { guides } = await import("../components/ExerciseGuide");
  expect(Object.keys(guides).sort()).toEqual(
    catalog.map((ex) => ex.name).sort(),
  );
});
