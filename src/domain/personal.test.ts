import { it, expect } from "vitest";
import { generate, validPlan } from "./workout";
import { initial, choices, rests } from "./profile";
import { personalize } from "./personal";
import { sequence } from "./timer";
const seed = generate("2026-12-14");
const p = {
  ...initial,
  days: choices.days.slice(0, 5),
  level: "Средний",
  gear: ["Коврик"],
};
it("fits preparation and pauses in each block", () => {
  for (const minutes of [10, 11, 30, 45, 120])
    for (const rest of rests)
      for (const level of choices.level) {
        const { plan } = personalize(seed, { ...p, level, minutes, rest });
        expect(validPlan(plan, seed.date, true)).toBe(true);
        const all = plan.blocks.flatMap((b) => b.exercises);
        const phases = sequence(all, rest);
        expect(
          plan.blocks.map((b) =>
            phases
              .filter((x) => all[x.index].stage === b.stage)
              .reduce((a, x) => a + x.seconds, 0),
          ),
        ).toEqual([10, 20, 20, 10].map((n) => n * minutes));
      }
});
it("filters equipment and limitations before matching muscle groups", () => {
  const { plan, missed } = personalize(seed, {
    ...p,
    limits: choices.limits,
    focus: ["Ягодицы"],
  });
  expect(missed).toEqual(["Ягодицы"]);
  expect(new Set(plan.blocks[2].exercises.map((e) => e.name))).toEqual(
    new Set(["Подъёмы на носки"]),
  );
  expect(JSON.stringify(plan)).not.toMatch(/животом|ребёнка|резинк|гантел/);
});
it("selects only available light equipment and keeps the draw stable", () => {
  const settings = {
    ...p,
    gear: ["Коврик", "Резинки", "Гантели"],
    bands: ["Лёгкое"],
    dumbbells: [2.5, 1],
    focus: ["Ягодицы"],
  };
  const result = personalize(seed, settings);
  expect(result).toEqual(personalize(seed, settings));
  expect(JSON.stringify(result)).toContain("гантель 1 кг");
  expect(JSON.stringify(result)).toContain("резинку");
});
it("previews the next slot on rest days and reports missing groups", () => {
  expect(personalize(seed, { ...p, days: ["Ср"] })).toMatchObject({
    restDay: true,
    next: "Ср",
  });
  expect(personalize({ ...seed, date: "2026-12-16" }, p).missed).toEqual([
    "Кор",
  ]);
  expect(personalize({ ...seed, date: "2026-12-15" }, p).names[0]).toBe(
    "Отжимания от стены",
  );
});
it("rotates priorities across weeks even with only one available day", () => {
  const settings = { ...p, days: ["Пн"], focus: ["Грудь", "Икры"] };
  const first = personalize(seed, settings);
  const second = personalize({ ...seed, date: "2026-12-21" }, settings);
  expect(new Set([first.names[0], second.names[0]])).toEqual(
    new Set(["Подъёмы на носки", "Отжимания от стены"]),
  );
});
