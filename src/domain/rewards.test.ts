import { it, expect } from "vitest";
import { rewards } from "./rewards";
const full = { done: 10, total: 10, seconds: 1200 };
const partial = { ...full, done: 1, seconds: 60 };
const days = ["Пн", "Ср", "Пт"];
const results = { "2026-12-14": full, "2026-12-16": full, "2026-12-18": full };
it("does not award imaginary workouts or early starts", () => {
  const d = rewards("2026-12-14", {}, { "2026-12-14": 0 });
  expect(d.badges).toHaveLength(9);
  expect(d).toMatchObject({ xp: 0, streak: 0, unlocked: 0, level: "Новичок" });
});
it("counts a partial day only once, replacing it after completion", () => {
  const day = "2026-12-14";
  expect(rewards(day, { [day]: partial }, {}, days).xp).toBe(30);
  expect(rewards(day, { [day]: full }, {}, days).xp).toBe(120);
});
it("skips rest days and keeps the streak through today", () => {
  const d = rewards("2026-12-21", results, {}, days);
  expect(d).toMatchObject({
    streak: 3,
    perfect: 1,
    unlocked: 4,
    xp: 430,
    level: "В движении",
  });
  expect(rewards("2026-12-22", results, {}, days)).toMatchObject({
    streak: 0,
    unlocked: 4,
  });
});
it("handles year boundaries and ignores future results", () => {
  const d = rewards(
    "2027-01-01",
    { "2026-12-30": full, "2027-01-02": full },
    {},
    days,
  );
  expect(d.week[0].date).toBe("2026-12-28");
  expect(d.week[5].full).toBe(false);
  expect(d.streak).toBe(1);
});
it("unlocks the return and first increase badges only after the conditions are met", () => {
  const d = rewards(
    "2026-12-22",
    { ...results, "2026-12-22": full },
    { "2026-12-22": 1 },
  );
  expect(d.badges[6].earned).toBe(false);
  expect(d.badges[8].earned).toBe(false);
  const next = rewards(
    "2026-12-26",
    { ...results, "2026-12-26": full },
    { "2026-12-22": 1 },
  );
  expect(next.badges[6].earned && next.badges[8].earned).toBe(true);
});
it("caps the level, not XP", () => {
  const many = Object.fromEntries(
    Array.from({ length: 110 }, (_, i) => [
      new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10),
      full,
    ]),
  );
  expect(rewards("2026-12-01", many, {})).toMatchObject({
    level: "Мастер",
    percent: 100,
    xp: 11100,
  });
});
