import { nextWeight } from "./progress";
import { additions, byName, equipment } from "./moves";
import { choices, type Profile } from "./profile";
import { catalog, stages, type DailyWorkout } from "./workout";

export const muscles: Record<string, string[]> = {
  ...Object.fromEntries(additions.map((move) => [move.name, move.muscles])),
  Приседания: ["Квадрицепсы", "Ягодицы"],
  "Выпады назад": ["Ягодицы", "Квадрицепсы"],
  "Ягодичный мост": ["Ягодицы", "Задняя поверхность бедра"],
  "Отжимания от стены": ["Грудь", "Руки", "Плечи"],
  "Подъёмы на носки": ["Икры"],
};
const floor = ["Ягодичный мост", "Дыхание животом", "Поза ребёнка"];
const onFloor = (name: string) =>
  floor.includes(name) || byName.get(name)?.gear.includes("mat");
const split = [
  ["Ягодицы", "Квадрицепсы"],
  ["Спина", "Плечи", "Руки"],
  ["Кор"],
  ["Ягодицы", "Задняя поверхность бедра"],
  [],
];

export function allowed(name: string, p: Profile) {
  const move = byName.get(name);
  const has = (x: string) => p.limits.includes(x);
  if (
    name.startsWith("Отжимания ") &&
    name !== "Отжимания от стены" &&
    (has("Только стоя") || has("Без упражнений лёжа"))
  )
    return false;
  if (
    onFloor(name) &&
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
  if (move) {
    if (move.gear.some((key) => !p.gear.includes(equipment[key]))) return false;
    if (move.flags.includes("jump") && has("Без прыжков")) return false;
    if (move.flags.includes("wrist") && has("Без опоры на запястья"))
      return false;
    if (move.flags.includes("squat") && has("Без глубоких приседаний"))
      return false;
    if (move.flags.includes("medium") && choices.level.indexOf(p.level) < 2)
      return false;
    if (
      move.gear.includes("db") &&
      !(Math.min(...p.dumbbells) <= (p.level === "Начальный" ? 1 : 2.5))
    )
      return false;
    if (move.gear.includes("ankle") && !(Math.min(...p.ankles) <= 1))
      return false;
    if (
      move.gear.includes("band") &&
      !p.bands.includes("Лёгкое") &&
      !(p.bands.includes("Среднее") && choices.level.indexOf(p.level) >= 2)
    )
      return false;
  }
  return true;
}

function option(name: string, p: Profile, step: number) {
  const gear = byName.get(name)?.gear;
  const weight = (weights: number[]) =>
    String(Math.min(...weights)).replace(".", ",") + " кг";
  if (gear?.includes("db"))
    return (
      (name === "Удержание гантели сбоку" ? "Гантель " : "Гантели по ") +
      weight([nextWeight(p.dumbbells, p.level === "Начальный" ? 0 : step)])
    );
  if (gear?.includes("ankle")) return "Утяжелители по " + weight(p.ankles);
  if (gear?.includes("band"))
    return p.bands.includes("Лёгкое") &&
      !(
        step >= 4 &&
        choices.level.indexOf(p.level) >= 2 &&
        p.bands.includes("Среднее")
      )
      ? "Лёгкая резинка"
      : "Средняя резинка";
  if (p.level === "Начальный") return;
  if (
    name === "Ягодичный мост" &&
    p.gear.includes("Резинки") &&
    p.bands.includes("Лёгкое")
  )
    return "Можно надеть лёгкую резинку выше колен.";
  const kg = nextWeight(p.dumbbells, step);
  if (name === "Приседания" && p.gear.includes("Гантели") && kg <= 2.5)
    return (
      "Можно держать гантель " + String(kg).replace(".", ",") + " кг у груди."
    );
}

export function equipmentLabel(name: string, p?: Profile, step = 0) {
  if (name === "Отжимания от опоры") return "Устойчивая опора";
  const gear = byName.get(name)?.gear ?? [];
  const detail = p ? option(name, p, step) : undefined;
  const labels: string[] = gear.map((key) =>
    detail && ["db", "ankle", "band"].includes(key) ? detail : equipment[key],
  );
  if (floor.includes(name)) labels.push(equipment.mat);
  if (detail && name === "Ягодичный мост")
    labels.push("Лёгкая резинка (по желанию)");
  if (detail && name === "Приседания" && p)
    labels.push(
      "Гантель " +
        String(nextWeight(p.dumbbells, step)).replace(".", ",") +
        " кг (по желанию)",
    );
  return labels.join(" · ");
}

export function schedule(date: string, p: Profile) {
  const day = (new Date(date + "T12:00").getDay() + 6) % 7;
  const days = choices.days.filter((d) => p.days.includes(d));
  const next = Array.from(
    { length: 7 },
    (_, i) => choices.days[(day + i) % 7],
  ).find((d) => days.includes(d))!;
  const slot = days.indexOf(next);
  // Count whole weeks from a Monday using UTC to avoid daylight saving shifts.
  const week =
    Math.floor((Date.parse(date) - Date.UTC(1970, 0, 5)) / 604800000) +
    Number(choices.days.indexOf(next) < day);
  const rotation = week * days.length + slot;
  const targets = p.focus.length
    ? [p.focus[rotation % p.focus.length]]
    : days.length >= 4
      ? split[slot % 5]
      : [];
  return { next, targets, restDay: next !== choices.days[day] };
}
// The synced daily draw fixes the order across devices and offline reloads.
export function personalize(seed: DailyWorkout, p: Profile, step = 0) {
  const { next, targets, restDay } = schedule(seed.date, p);
  const budgets = [10, 20, 20, 10].map((n) => n * p.minutes);
  const level = choices.level.indexOf(p.level);
  const blocks = stages.map((stage, i) => {
    // Shuffle deterministically from the synced draw, including moves without a legacy ID.
    let state = 2166136261;
    for (const ch of seed.date +
      seed.blocks[i].exercises.map((e) => e.name).join("|")) {
      state = Math.imul(state ^ ch.charCodeAt(0), 16777619);
    }
    const pool = catalog.filter(
      (ex) =>
        ex.stage === stage &&
        allowed(ex.name, p) &&
        (!ex.name.startsWith("Отжимания ") ||
          ex.name === "Отжимания от стены" ||
          (ex.name === "Отжимания от пола" && level >= 2)),
    );
    for (let j = pool.length - 1; j > 0; j--) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const k = Math.floor((state / 4294967296) * (j + 1));
      [pool[j], pool[k]] = [pool[k], pool[j]];
    }
    const score = (name: string) => {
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
          byName
            .get(name)
            ?.gear.some((key) => ["db", "band", "bell"].includes(key)));
      return priority ? 1 : 0;
    };
    pool.sort((a, b) => score(b.name) - score(a.name));
    const available = budgets[i] - (i ? Math.max(30, p.rest) : 5);
    const target = i === 1 || i === 2 ? 35 + level * 8 : 45;
    const count = Math.max(
      1,
      Math.round((available + p.rest) / (target + p.rest)),
    );
    const work = available - (count - 1) * p.rest;
    const width = i === 2 ? Math.min(pool.length, count, 3) : pool.length;
    if (i === 2) {
      const fullBody = [
        ["Ягодицы", "Квадрицепсы", "Задняя поверхность бедра"],
        ["Грудь", "Спина", "Плечи", "Руки"],
        ["Кор"],
      ];
      const groups = targets.length ? targets.map((t) => [t]) : fullBody;
      const selected: typeof pool = [];
      const pick = (group: string[]) => {
        const candidates = pool.filter(
          (e) =>
            !selected.includes(e) &&
            muscles[e.name].some((m) => group.includes(m)),
        );
        const choice =
          candidates.find((e) => group.includes(muscles[e.name][0])) ??
          candidates[0];
        if (choice) selected.push(choice);
      };
      for (const group of groups) pick(group);
      // Keep a single focus prominent, with complementary movements when needed.
      if (targets.length === 1) pick(targets);
      for (const group of fullBody)
        if (!selected.some((e) => group.includes(muscles[e.name][0])))
          pick(group);
      for (const e of pool) if (!selected.includes(e)) selected.push(e);
      pool.splice(0, pool.length, ...selected.slice(0, width));
      pool.sort((a, b) => Number(onFloor(a.name)) - Number(onFloor(b.name)));
    }
    const exercises = Array.from({ length: count }, (_, j) => {
      const ex = pool[j % width];
      return {
        ...ex,
        seconds: Math.floor(work / count) + Number(j < work % count),
        hint: option(ex.name, p, step),
      };
    });
    if (i === 3 || i === 0)
      exercises.sort(
        (a, b) => Number(onFloor(a.name)) - Number(onFloor(b.name)),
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
    restDay,
    missed,
    targets,
    names,
    primary: [...new Set(names.map((name) => muscles[name][0]))],
    budgets,
  };
}
