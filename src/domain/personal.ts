import { choices, type Profile } from "./profile";
import { catalog, stages, type DailyWorkout } from "./workout";

const muscles: Record<string, string[]> = {
  Приседания: ["Квадрицепсы", "Ягодицы"],
  "Выпады назад": ["Ягодицы", "Квадрицепсы"],
  "Ягодичный мост": ["Ягодицы", "Задняя поверхность бедра"],
  "Отжимания от стены": ["Грудь", "Руки", "Плечи"],
  "Подъёмы на носки": ["Икры"],
};
const floor = ["Ягодичный мост", "Дыхание животом", "Поза ребёнка"];
const split = [
  ["Ягодицы", "Квадрицепсы"],
  ["Спина", "Плечи", "Руки"],
  ["Кор"],
  ["Ягодицы", "Задняя поверхность бедра"],
  [],
];

function allowed(name: string, p: Profile) {
  const has = (x: string) => p.limits.includes(x);
  if (
    floor.includes(name) &&
    (!p.gear.includes("Коврик") ||
      has("Только стоя") ||
      has("Без упражнений лёжа"))
  )
    return false;
  if (
    has("Без опоры на запястья") &&
    ["Отжимания от стены", "Поза ребёнка"].includes(name)
  )
    return false;
  if (
    has("Без глубоких приседаний") &&
    ["Приседания", "Выпады назад", "Поза ребёнка"].includes(name)
  )
    return false;
  // All dynamic movements in this catalog are walking variations.
  return true;
}

function option(name: string, p: Profile) {
  if (p.level === "Начальный") return;
  if (name === "Ягодичный мост" && p.bands.includes("Лёгкое"))
    return "Можно надеть лёгкую резинку выше колен.";
  const kg = Math.min(...p.dumbbells);
  if (name === "Приседания" && kg <= 2.5)
    return (
      "Можно держать гантель " + String(kg).replace(".", ",") + " кг у груди."
    );
}

// The synced daily draw fixes the order across devices and offline reloads.
export function personalize(seed: DailyWorkout, p: Profile) {
  const day = (new Date(seed.date + "T12:00").getDay() + 6) % 7;
  const days = choices.days.filter((d) => p.days.includes(d));
  const next = Array.from(
    { length: 7 },
    (_, i) => choices.days[(day + i) % 7],
  ).find((d) => days.includes(d))!;
  const slot = days.indexOf(next);
  // Count whole weeks from a Monday using UTC to avoid daylight saving shifts.
  const week =
    Math.floor((Date.parse(seed.date) - Date.UTC(1970, 0, 5)) / 604800000) +
    Number(choices.days.indexOf(next) < day);
  const rotation = week * days.length + slot;
  const targets = p.focus.length
    ? [p.focus[rotation % p.focus.length]]
    : days.length >= 4
      ? split[slot % 5]
      : [];
  const budgets = [10, 20, 20, 10].map((n) => n * p.minutes);
  const level = choices.level.indexOf(p.level);
  const blocks = stages.map((stage, i) => {
    const order = seed.blocks[i].exercises.map((e) => e.name);
    const score = (name: string) => {
      const focus =
        muscles[name]?.filter((m) => targets.includes(m)).length ?? 0;
      const priority =
        (p.goals.some((goal) =>
          ["Повысить выносливость", "Больше двигаться", "Снизить вес"].includes(
            goal,
          ),
        ) &&
          ["Подъёмы коленей", "Шаги с хлопком"].includes(name)) ||
        (p.goals.includes("Улучшить мобильность") &&
          ["Вращения тазом", "Повороты корпуса"].includes(name)) ||
        (p.goals.includes("Развить гибкость") && name.startsWith("Растяжка")) ||
        (p.goals.includes("Укрепить мышцы") &&
          ["Приседания", "Отжимания от стены", "Ягодичный мост"].includes(
            name,
          ));
      return (
        10 * focus +
        5 * Number(priority) -
        (order.includes(name) ? order.indexOf(name) : 4)
      );
    };
    const pool = catalog
      .filter((ex) => ex.stage === stage && allowed(ex.name, p))
      .sort((a, b) => score(b.name) - score(a.name));
    const available = budgets[i] - (i ? Math.max(30, p.rest) : 5);
    const target = i === 1 || i === 2 ? 35 + level * 8 : 45;
    const count = Math.max(
      1,
      Math.round((available + p.rest) / (target + p.rest)),
    );
    const work = available - (count - 1) * p.rest;
    const width =
      i === 2 ? Math.min(pool.length, count, count === 4 ? 2 : 3) : pool.length;
    const exercises = Array.from({ length: count }, (_, j) => {
      const ex = pool[j % width];
      return {
        ...ex,
        seconds: Math.floor(work / count) + Number(j < work % count),
        hint: option(ex.name, p),
      };
    });
    if (i === 2 || i === 3)
      exercises.sort(
        (a, b) =>
          Number(floor.includes(a.name)) - Number(floor.includes(b.name)),
      );
    return { stage, exercises };
  });
  const names = [...new Set(blocks[2].exercises.map((e) => e.name))];
  const missed = targets.filter(
    (t) => !names.some((n) => muscles[n].includes(t)),
  );
  return {
    plan: { date: seed.date, blocks },
    next,
    restDay: next !== choices.days[day],
    missed,
    names,
    primary: [...new Set(names.map((name) => muscles[name][0]))],
    budgets,
  };
}
