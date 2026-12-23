import { choices } from "./profile";
import type { Results } from "./calendar";
import type { Ratings } from "./progress";

const levels = [
  "Новичок",
  "В движении",
  "В ритме",
  "Любитель",
  "Атлет",
  "Мастер",
];
const thresholds = [0, 300, 1000, 2500, 5000, 10000];
const ms = 86400000;
const numberOfDay = (date: string) => Date.parse(date) / ms;
const iso = (n: number) => new Date(n * ms).toISOString().slice(0, 10);
const weekday = (n: number) =>
  new Date(n * ms).getUTCDay() === 0 ? 6 : new Date(n * ms).getUTCDay() - 1;

export function rewards(
  today: string,
  results: Results,
  ratings: Ratings,
  days: string[] = [],
) {
  const current = numberOfDay(today);
  const dates = Object.keys(results)
    .filter((d) => d <= today && results[d].done > 0)
    .sort();
  const full = new Set(
    dates.filter((d) => results[d].done === results[d].total).map(numberOfDay),
  );
  const planned = (n: number) => days.includes(choices.days[weekday(n)]);
  const monday = current - weekday(current);
  const week = choices.days.map((label, i) => {
    const n = monday + i;
    return {
      label,
      date: iso(n),
      planned: planned(n),
      full: full.has(n),
      partial: n <= current && !full.has(n) && !!results[iso(n)],
    };
  });
  const weeks = new Map<number, number>();
  let streak = 0,
    best = 0,
    previous: number | undefined;
  function missed(from: number, until: number) {
    for (let n = from + 1; n < Math.min(until, from + 8); n++)
      if (planned(n)) return true;
    return false;
  }
  for (const n of full) {
    if (!planned(n)) continue;
    const start = n - weekday(n);
    weeks.set(start, (weeks.get(start) ?? 0) + 1);
    streak = previous === undefined || missed(previous, n) ? 1 : streak + 1;
    best = Math.max(best, streak);
    previous = n;
  }
  if (previous !== undefined && missed(previous, current)) streak = 0;
  const perfect = [...weeks.values()].filter((n) => n === days.length).length;
  const minutes = Math.floor(
    dates.reduce((sum, d) => sum + results[d].seconds, 0) / 60,
  );
  const returned = dates.some(
    (d, i) =>
      i > 0 &&
      numberOfDay(d) - numberOfDay(dates[i - 1]) >= 8 &&
      full.has(numberOfDay(d)),
  );
  const increased = Object.keys(ratings).some(
    (d) => d < today && ratings[d] === 1,
  );
  const badge = (
    title: string,
    description: string,
    value: number,
    goal = 1,
  ) => ({
    title,
    description,
    value: Math.min(goal, value),
    goal,
    earned: value >= goal,
  });
  const badges = [
    badge("Первый шаг", "Завершить тренировку", full.size),
    badge("В ритме", "Три занятия подряд по плану", best, 3),
    badge(
      "Отличная неделя",
      "Выполнить план на неделю",
      Math.max(0, ...weeks.values()),
      days.length || 1,
    ),
    badge("Десятка", "10 полных тренировочных дней", full.size, 10),
    badge("Час для себя", "60 минут занятий", minutes, 60),
    badge("Привычка", "30 полных тренировочных дней", full.size, 30),
    badge("Сильнее вчерашнего", "Первое повышение нагрузки", Number(increased)),
    badge("Марафонец", "100 полных тренировочных дней", full.size, 100),
    badge(
      "Возвращение",
      "Завершить занятие после 7 дней отдыха",
      Number(returned),
    ),
  ];
  const unlocked = badges.filter((b) => b.earned).length;
  const nearest = badges
    .filter((b) => !b.earned)
    .sort((a, b) => b.value / b.goal - a.value / a.goal)[0];
  const xp =
    full.size * 100 +
    (dates.length - full.size) * 30 +
    perfect * 50 +
    unlocked * 20;
  const index = thresholds.filter((t) => t <= xp).length - 1;
  const next = thresholds[index + 1];
  return {
    lastActivity: dates.at(-1),
    week,
    streak,
    perfect,
    badges,
    nearest,
    unlocked,
    xp,
    level: levels[index],
    next,
    percent: next
      ? (100 * (xp - thresholds[index])) / (next - thresholds[index])
      : 100,
  };
}
export type Rewards = ReturnType<typeof rewards>;
