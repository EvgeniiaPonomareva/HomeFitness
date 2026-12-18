import { cooldownRest } from "./timer";
import { nextWeight } from "./progress";
import { additions, byName, equipment } from "./moves";
import { initial, choices, type Profile } from "./profile";
import { catalog, type Exercise, type DailyWorkout } from "./workout";

export const muscles: Record<string, string[]> = {
  ...Object.fromEntries(additions.map((move) => [move.name, move.muscles])),
  "Растяжка плеч": ["Плечи"],
  "Растяжка икр": ["Икры"],
  "Наклоны в стороны": ["Кор", "Спина"],
  "Поза ребёнка": ["Спина", "Ягодицы"],
  "Растяжка трицепса": ["Руки"],
  "Растяжка передней поверхности бедра": ["Квадрицепсы"],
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
const warmOrder = [
  85, 29, 0, 21, 20, 4, 27, 26, 31, 3, 22, 2, 28, 30, 23, 24, 25, 1, 73,
];
export function orderBlock(list: Exercise[]) {
  const rank = (e: Exercise) => {
    const id = catalog.findIndex((item) => item.name === e.name);
    if (e.stage === "Разминка") return warmOrder.indexOf(id);
    if (e.stage === "Заминка")
      return id === 18 ? 4 : id === 86 ? 3 : onFloor(e.name) ? 2 : 1;
    return 0;
  };
  return [...list].sort((a, b) => rank(a) - rank(b));
}
const guest: Profile = {
  ...initial,
  level: "Базовый",
  days: choices.days,
  gear: ["Коврик"],
};
export function personalize(
  seed: DailyWorkout,
  p: Profile = guest,
  step = 0,
  previous: readonly string[] = [],
  replaced: readonly string[] = [],
) {
  const { next, targets, restDay } = schedule(seed.date, p);
  const transition = Math.max(30, p.rest);
  const cool = Math.min(
    300,
    p.minutes * 10 + (p.goals.includes("Развить гибкость") ? 40 : 20),
  );
  const strength = p.minutes * 60 - 305 - cool;
  const budgets = [300, strength, cool];
  const level = choices.level.indexOf(p.level);
  // Equivalent alternatives vary with the synchronised draw. Movement families keep their order.
  const seedIds = seed.blocks[2].exercises.map((e) =>
    catalog.findIndex((x) => x.name === e.name),
  );
  const roll = seedIds.reduce((v, n) => v * 5 + n - 10, 0);
  const alternatives = (...ids: number[]) => [
    ...ids.slice(roll % ids.length),
    ...ids.slice(0, roll % ids.length),
  ];
  const resistance = p.goals.includes("Укрепить мышцы");
  const families = [
    [...(resistance ? [63] : []), ...alternatives(10, 54)],
    resistance ? [60, 45] : alternatives(60, 45),
    [...alternatives(56, 62), 44],
    [75, ...(level >= 2 ? [80] : []), 11, 47],
    [...alternatives(12, 50, 51, 65)],
    [58, 59, 48],
    [57],
    [61, 14],
    [...alternatives(69, 70, 72), 46],
    [55, 13],
    [52],
    [68, 64],
  ];
  // Prefer one fresh variant per movement family. If the pool is narrow,
  // use the other allowed variants before bringing back a previous exercise.
  const recent = new Set([...previous, ...replaced]);
  const groups = families.map((ids) =>
    ids.map((id) => catalog[id]).filter((ex) => allowed(ex.name, p)),
  );
  if (
    targets.includes("Руки") &&
    !groups
      .flat()
      .some((e) => muscles[e.name][0] === "Руки" && !recent.has(e.name))
  )
    groups.push([catalog[49]]);
  const fresh = groups.map((group) => group.filter((e) => !recent.has(e.name)));
  const pool = fresh.flatMap((group) => group.slice(0, 1));
  if (recent.size) {
    const spare = fresh.flatMap((group) => group.slice(1));
    for (const target of targets) {
      if (!pool.some((e) => muscles[e.name][0] === target)) {
        const extra = spare.find((e) => muscles[e.name][0] === target);
        if (extra) pool.push(extra);
      }
    }
    const add = (ex: Exercise) => {
      if (!pool.includes(ex)) pool.push(ex);
    };
    if (pool.length < 3) spare.forEach(add);
    // Keep the last completed workout excluded even if every alternative was previewed.
    if (!pool.length)
      groups
        .flat()
        .filter((e) => !previous.includes(e.name))
        .forEach(add);
    if (!pool.length) groups.flat().forEach(add);
  }
  const whole = [
    ["Квадрицепсы", "Ягодицы", "Задняя поверхность бедра"],
    ["Спина", "Грудь", "Плечи", "Руки"],
    ["Кор"],
  ];
  const available = strength - transition;
  const tempo = p.goals.includes("Повысить выносливость") ? 5 : 0;
  const count = Math.min(
    100,
    Math.max(
      1,
      Math.round((available + p.rest) / (45 + level * 5 + tempo + p.rest)),
    ),
  );
  const selected: Exercise[] = [];
  function pick(group: string[]) {
    const candidates = pool.filter(
      (e) =>
        !selected.includes(e) && muscles[e.name].some((m) => group.includes(m)),
    );
    const item =
      candidates.find((e) => group.includes(muscles[e.name][0])) ??
      candidates[0];
    if (item) selected.push(item);
  }
  const focus = targets.map((t) => [t]);
  for (const group of focus.length ? focus : whole) pick(group);
  if (focus.length === 1) pick(targets);
  for (const group of whole)
    if (!selected.some((e) => group.includes(muscles[e.name][0]))) pick(group);
  for (const e of pool) if (!selected.includes(e)) selected.push(e);
  const width = Math.min(
    count,
    selected.length,
    Math.max(3, Math.ceil(count / 4)),
  );
  const chosen = selected.slice(0, width);
  const position = (e: Exercise) =>
    [
      "Ягодичный мост",
      "Мёртвый жук",
      "Короткие скручивания",
      "Жим гантелей лёжа",
    ].includes(e.name)
      ? 2
      : onFloor(e.name) || e.name === "Отжимания от пола"
        ? 1
        : 0;
  const sets = Array.from({ length: count }, (_, i) => chosen[i % width]);
  sets.sort(
    (a, b) =>
      position(a) - position(b) || chosen.indexOf(a) - chosen.indexOf(b),
  );
  const work = available - (count - 1) * p.rest;
  const exercises = sets.map((ex, i) => ({
    ...ex,
    seconds: Math.floor(work / count) + Number(i < work % count),
    hint: option(ex.name, p, step),
  }));
  const names = [...new Set(exercises.map((e) => e.name))];
  const missed = targets.filter(
    (t) => !names.some((n) => muscles[n].includes(t)),
  );
  // The legacy draw omits a different warm-up movement on each shuffle.
  const variant = catalog
    .slice(0, 5)
    .findIndex((e) => !seed.blocks[0].exercises.some((x) => x.name === e.name));
  const warm = warmup(exercises, p, variant);
  const end = cooldown(exercises, p, cool - transition);
  const n = end.length;
  const time = cool - transition - (n - 1) * cooldownRest;
  const blocks: DailyWorkout["blocks"] = [
    { stage: "Разминка", exercises: warm },
    { stage: "Силовой блок", exercises },
    {
      stage: "Заминка",
      exercises: end.map((ex, i) => ({
        ...ex,
        seconds: Math.floor(time / n) + Number(i < time % n),
      })),
    },
  ];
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

// Give primary movers more weight and cover distinct muscles before repeating.
export function cooldown(sets: Exercise[], p: Profile, seconds: number) {
  const load = new Map<string, number>();
  for (const ex of sets)
    muscles[ex.name]?.forEach((m, i) => {
      // Rows work the elbow flexors. The arm stretch in the catalog targets triceps.
      if (m === "Руки" && ex.name === "Тяга гантелей в наклоне") return;
      load.set(m, (load.get(m) ?? 0) + (i === 0 ? 2 : 1));
    });
  const candidates = catalog.filter(
    (e) =>
      e.stage === "Заминка" &&
      allowed(e.name, p) &&
      muscles[e.name]?.some((m) => load.has(m)),
  );
  const stretches: Exercise[] = [];
  const slots = Math.max(
    1,
    Math.round((seconds + cooldownRest) / (40 + cooldownRest)) - 1,
  );
  while (candidates.length && stretches.length < slots) {
    const score = (ex: Exercise) =>
      muscles[ex.name].reduce((sum, m) => sum + (load.get(m) ?? 0), 0);
    candidates.sort((a, b) => score(b) - score(a));
    const next = candidates.shift()!;
    stretches.push(next);
    muscles[next.name].forEach((m) => load.delete(m));
  }
  const end = stretches.length
    ? Array.from(
        {
          length: Math.max(
            stretches.length,
            Math.ceil((seconds + cooldownRest) / (120 + cooldownRest)) - 1,
          ),
        },
        (_, i) => stretches[i % stretches.length],
      )
    : [];
  end.push(allowed(catalog[18].name, p) ? catalog[18] : catalog[86]);
  return orderBlock(end);
}

// Six mobility intervals from neck to feet, then four easy movement rehearsals.
// IDs reuse existing illustrated movements without their strength prescriptions.
const mobility = [
  [85, 0, 20, 3, 2, 25],
  [85, 29, 21, 22, 28, 24],
  [85, 0, 21, 22, 2, 25],
  [85, 29, 20, 3, 28, 24],
  [85, 0, 21, 3, 28, 25],
];
const preparation: Record<string, number[]> = {
  Ягодицы: [36, 54, 30, 28],
  Квадрицепсы: [54, 23, 30, 43],
  "Задняя поверхность бедра": [45, 7, 24, 43],
  Икры: [14, 24, 1, 43],
  Спина: [44, 31, 27, 26],
  Грудь: [27, 4, 35, 20],
  Плечи: [20, 4, 29, 26],
  Руки: [21, 35, 4, 20],
  Кор: [33, 22, 34, 3, 35],
};
export function warmup(
  sets: Exercise[],
  p: Profile,
  variant: number,
): Exercise[] {
  const base = mobility[variant] ?? mobility[0];
  const selected = new Set(base);
  const groups = [...new Set(sets.map((e) => e.name))].map(
    (name) => muscles[name] ?? [],
  );
  const priorities = new Set([...groups.map((g) => g[0]), ...groups.flat()]);
  for (let round = 0; round < 4 && selected.size < 10; round++) {
    for (const m of priorities) {
      const id = preparation[m]?.find(
        (i) => !selected.has(i) && allowed(catalog[i].name, p),
      );
      if (id !== undefined) selected.add(id);
      if (selected.size === 10) break;
    }
  }
  for (const id of [35, 43, 30, 1]) {
    if (selected.size === 10) break;
    selected.add(id);
  }
  return [...selected].map((id) => ({
    ...catalog[id],
    stage: "Разминка",
    seconds: 30,
  }));
}
