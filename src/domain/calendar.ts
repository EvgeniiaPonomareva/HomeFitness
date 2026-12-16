import { choices, type Profile } from "./profile";
import type { Ratings } from "./progress";
export type Result = { done: number; total: number; seconds: number };
export type Results = Record<string, Result>;
export function better(a: Result, b?: Result) {
  if (!b) return true;
  return (
    (a.done * b.total - b.done * a.total ||
      a.done - b.done ||
      a.seconds - b.seconds) > 0
  );
}
export function localDate(date: Date) {
  return date.toLocaleDateString("sv-SE");
}
export function monthDays(date: string, offset = 0) {
  const d = new Date(date + "T12:00");
  d.setMonth(d.getMonth() + offset, 1);
  const pad = (d.getDay() + 6) % 7;
  const first = localDate(d);
  d.setMonth(d.getMonth() + 1, 0);
  const days = Array.from(
    { length: d.getDate() },
    (_, i) => first.slice(0, 8) + String(i + 1).padStart(2, "0"),
  );
  return { first, pad, days };
}
export const labels = {
  complete: "Выполнено",
  partial: "Частично",
  rated: "Есть оценка",
  planned: "По плану",
  rest: "Отдых",
  empty: "Нет записи",
};
export function status(
  day: string,
  today: string,
  results: Results,
  ratings: Ratings,
  profile?: Profile,
) {
  const result = results[day];
  if (result) return result.done === result.total ? "complete" : "partial";
  if (day in ratings) return "rated";
  if (day < today || !profile) return "empty";
  const index = (new Date(day + "T12:00").getDay() + 6) % 7;
  return profile.days.includes(choices.days[index]) ? "planned" : "rest";
}
