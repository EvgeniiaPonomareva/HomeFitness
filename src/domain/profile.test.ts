import { it, expect } from "vitest";
import { initial, choices, withGear, validProfile, weightOK } from "./profile";
import { generate } from "./workout";
import { sequence } from "./timer";
const profile = {
  ...initial,
  level: choices.level[0],
  goals: [choices.goals[0]],
  days: ["Пн"],
  gear: ["Гантели", "Резинки"],
  dumbbells: [1, 2.5],
  bands: ["Лёгкое", "Среднее"],
};
it("сохраняет несколько весов и сопротивлений", () => {
  expect(validProfile(profile)).toBe(true);
  expect(weightOK(1.25)).toBe(true);
});
it("очищает параметры удалённого инвентаря", () => {
  expect(withGear(profile, [])).toMatchObject({ bands: [], dumbbells: [] });
});
it("отклоняет посторонние поля и неполные ответы", () => {
  for (const bad of [
    { days: [] },
    { email: "test" },
    { bands: [] },
    { dumbbells: [-1] },
    { minutes: 0 },
    { gear: [] },
  ])
    expect(validProfile({ ...profile, ...bad })).toBe(false);
});
it("использует отдых профиля", () => {
  const phases = sequence(
    generate("2026-03-01").blocks.flatMap((b) => b.exercises),
    20,
  );
  expect(phases[7].seconds).toBe(20);
  expect(phases[5].seconds).toBe(30);
});
it("accepts legacy and solo profiles but rejects unknown exercise IDs", () => {
  for (const soloId of [null, 0, 80, 84])
    expect(validProfile({ ...profile, soloId })).toBe(true);
  for (const soloId of [-1, 85, 0.5, "80", undefined])
    expect(validProfile({ ...profile, soloId })).toBe(false);
});
