import { it, expect } from "vitest";
import { better, monthDays, status } from "./calendar";
import { initial } from "./profile";
import { schedule } from "./personal";
const profile = { ...initial, days: ["Пн", "Ср", "Пт"], focus: ["Кор"] };
const day = "2026-03-02";
it("starts on Monday and handles leap years", () => {
  expect(monthDays("2024-02-25").days.at(-1)).toBe("2024-02-29");
  expect(monthDays("2025-02-01").days).toHaveLength(28);
  expect(monthDays("2026-03-01").pad).toBe(6);
  expect(monthDays("2026-06-01").pad).toBe(0);
});
it("navigates months without skipping shorter ones", () => {
  expect(monthDays("2026-01-31", 1).first).toBe("2026-02-01");
  expect(monthDays("2026-01-31", -1).first).toBe("2025-12-01");
  expect(monthDays("2026-12-08", 1).first).toBe("2027-01-01");
});
it("does not infer past attendance from schedules or ratings", () => {
  expect(status(day, "2026-03-03", {}, {}, profile)).toBe("empty");
  expect(status(day, day, {}, { [day]: 0 }, profile)).toBe("rated");
  expect(status(day, day, {}, {})).toBe("empty");
});
it("matches the generator on upcoming training days", () => {
  for (const d of monthDays(day).days.slice(1)) {
    expect(status(d, day, {}, {}, profile)).toBe(
      schedule(d, profile).restDay ? "rest" : "planned",
    );
  }
});
it("keeps the most complete workout independently of rating", () => {
  const partial = { done: 3, total: 16, seconds: 190 };
  const full = { done: 2, total: 2, seconds: 100 };
  expect(better(full, partial)).toBe(true);
  expect(better(partial, full)).toBe(false);
  expect(better(full, full)).toBe(false);
  expect(status(day, day, { [day]: partial }, { [day]: 0 })).toBe("partial");
  expect(status(day, day, { [day]: full }, {})).toBe("complete");
});
