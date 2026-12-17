import { it, expect } from "vitest";
import { trained, hamster, type Journal } from "./hamster";
const log: Journal = {
  "2026-03-06": {
    schedule: ["Пн", "Ср", "Пт"],
    trained: trained(["Приседания", "Приседания"]),
  },
};
it("counts each trained zone once without rewarding unrelated movements", () => {
  expect(log["2026-03-06"].trained).toEqual(["Ноги"]);
  expect(trained(["Отжимания от стены"])).toEqual(["Верх тела"]);
  expect(hamster(log, {}, "2026-03-09")).toMatchObject({
    upper: false,
    lower: true,
    missed: 0,
  });
});
it("only reduces after the third missed scheduled day has ended", () => {
  expect(hamster(log, {}, "2026-03-13").levels.Ноги).toBe(2);
  expect(hamster(log, {}, "2026-03-14").levels.Ноги).toBe(1);
  expect(hamster(log, {}, "2026-05-01").levels.Ноги).toBe(1);
});
it("partial results break a streak without inventing muscles", () => {
  expect(
    hamster(
      log,
      { "2026-03-11": { done: 1, total: 3, seconds: 10 } },
      "2026-03-14",
    ),
  ).toMatchObject({ missed: 1, lower: true, upper: false });
});
it("keeps historical schedules and caps growth", () => {
  const history = { ...log, "2026-03-10": { schedule: [] } };
  expect(hamster(history, {}, "2026-03-20").missed).toBe(1);
  const daily = Object.fromEntries(
    Array.from({ length: 14 }, (_, i) => [
      "2026-04-" + (10 + i),
      { trained: ["Кор" as const] },
    ]),
  );
  expect(hamster(daily, {}, "2026-04-24").levels.Кор).toBe(10);
});
