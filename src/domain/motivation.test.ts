import { expect, it } from "vitest";
import { progressNote } from "./motivation";
import { rewards } from "./rewards";
const full = { done: 10, total: 10, seconds: 900 };
const plan = ["Пн", "Ср", "Пт"];
const results = { "2026-12-14": full, "2026-12-16": full };
it("counts scheduled full days and time-limits the weekly reminder", () => {
  const game = rewards("2026-12-17", results, {}, plan);
  const notes = progressNote(game);
  expect(notes.weekly?.text).toContain("2 из 3");
  expect(notes.weekly?.until).toBe("2026-12-20");
  expect(notes.level?.text).toContain("80 XP");
});
it("does not announce partial workouts or a completed week as unfinished", () => {
  expect(
    progressNote(
      rewards("2026-12-14", { "2026-12-14": { ...full, done: 1 } }, {}, plan),
    ).weekly,
  ).toBeUndefined();
  expect(
    progressNote(
      rewards("2026-12-18", { ...results, "2026-12-18": full }, {}, plan),
    ).weekly,
  ).toBeUndefined();
});
it("does not invent progress for a new user or a final level", () => {
  const game = rewards("2026-12-17", {}, {});
  expect(progressNote(game)).toEqual({ weekly: undefined, level: undefined });
  expect(
    progressNote({ ...game, xp: 11000, next: 10000 }).level,
  ).toBeUndefined();
});
import { nextReminder } from "./motivation";
it("shows next Tuesday for a Thursday guest with a Tuesday schedule", () => {
  expect(
    nextReminder(new Date(2026, 11, 17, 12, 40), ["Вт"], ["12:50"]),
  ).toEqual(new Date(2026, 11, 22, 12, 50));
});
it("skips completed days and past slots", () => {
  const now = new Date(2026, 11, 17, 12, 55);
  expect(nextReminder(now, ["Чт"], ["12:50", "19:00"])).toEqual(
    new Date(2026, 11, 17, 19),
  );
  expect(nextReminder(now, ["Чт"], ["12:50", "19:00"], "2026-12-17")).toEqual(
    new Date(2026, 11, 24, 12, 50),
  );
});
