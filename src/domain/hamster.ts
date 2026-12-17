import { muscles } from "./personal";
import { choices } from "./profile";
import type { Results } from "./calendar";

export const parts = ["Верх тела", "Кор", "Ноги"] as const;
type Part = (typeof parts)[number];
export type Journal = Record<string, { schedule?: string[]; trained?: Part[] }>;
export function trained(names: string[]): Part[] {
  const targets = new Set(names.flatMap((name) => muscles[name] ?? []));
  return parts.filter((_, i) =>
    [
      ["Спина", "Грудь", "Плечи", "Руки"],
      ["Кор"],
      ["Квадрицепсы", "Ягодицы", "Икры", "Задняя поверхность бедра"],
    ][i].some((name) => targets.has(name)),
  );
}

export function hamster(journal: Journal, results: Results, today: string) {
  const levels: Record<Part, number> = { "Верх тела": 1, Кор: 1, Ноги: 1 };
  let missed = 0;
  let schedule: string[] = [];
  const first = Object.keys(journal).sort()[0] ?? today;
  const cursor = new Date(first + "T00:00:00Z");
  for (
    ;
    cursor <= new Date(today + "T00:00:00Z");
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  ) {
    const date = cursor.toISOString().slice(0, 10);
    const entry = journal[date];
    schedule = entry?.schedule ?? schedule;
    if (entry?.trained || results[date]?.done) {
      for (const part of entry?.trained ?? [])
        levels[part] = Math.min(10, levels[part] + 1);
      missed = 0;
    } else if (
      date < today &&
      schedule.includes(choices.days[(cursor.getUTCDay() + 6) % 7])
    ) {
      missed++;
      if (missed >= 3)
        for (const part of parts) levels[part] = Math.max(1, levels[part] - 1);
    }
  }
  return {
    levels,
    missed,
    active: journal[today]?.trained,
    upper: levels["Верх тела"] > 1,
    lower: levels["Ноги"] > 1,
  };
}
