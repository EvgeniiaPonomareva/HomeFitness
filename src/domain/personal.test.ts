import { it, expect } from "vitest";
import { generate, validPlan } from "./workout";
import { initial, choices, rests } from "./profile";
import {
  warmup,
  cooldown,
  allowed,
  personalize,
  equipmentLabel,
} from "./personal";
import { sequence } from "./timer";
const seed = generate("2026-12-14");
const p = {
  ...initial,
  days: choices.days.slice(0, 5),
  level: "Средний",
  gear: ["Коврик"],
};
it("fits preparation and pauses in each block", () => {
  for (const minutes of [10, 11, 30, 45, 120])
    for (const rest of rests)
      for (const level of choices.level) {
        const { plan, budgets } = personalize(seed, {
          ...p,
          level,
          minutes,
          rest,
        });
        expect(validPlan(plan, seed.date, true)).toBe(true);
        const all = plan.blocks.flatMap((b) => b.exercises);
        const phases = sequence(all, rest);
        expect(
          plan.blocks.map((b) =>
            phases
              .filter((x) => all[x.index].stage === b.stage)
              .reduce((a, x) => a + x.seconds, 0),
          ),
        ).toEqual([305, budgets[1], budgets[2]]);
        expect(phases.reduce((sum, p) => sum + p.seconds, 0)).toBe(
          minutes * 60,
        );
      }
});
import { additions, equipment } from "./moves";
import { catalog } from "./workout";
import { encode, decode } from "../data/cloud";
import { guides } from "../components/ExerciseGuide";

it.each(choices.focus)("supports %s standing without equipment", (focus) => {
  const settings = { ...p, gear: [], limits: choices.limits, focus: [focus] };
  const result = personalize(seed, settings);
  expect(result.missed).toEqual([]);
  expect(result.primary).toContain(focus);
  expect(result.names.length).toBeGreaterThanOrEqual(2);
  expect(JSON.stringify(result.plan)).not.toMatch(
    /животом|ребёнка|резинк|гантел|Прыжки|стены|Выпад|Скакалка|платформ|планка/i,
  );
});
it("keeps the existing cloud protocol and accepts expanded player sessions", () => {
  const draw = generate(seed.date, undefined, () => 0.999);
  expect(encode(draw).every((id) => id < 20)).toBe(true);
  expect(decode(seed.date, encode(draw))).toEqual(draw);
  const result = personalize(draw, { ...p, focus: ["Кор"] });
  expect(validPlan(result.plan, seed.date, true)).toBe(true);
  expect(validPlan(result.plan, seed.date)).toBe(false);
  expect(result).toEqual(personalize(draw, { ...p, focus: ["Кор"] }));
  expect(
    personalize(
      generate(seed.date, draw, () => 0),
      p,
    ).plan,
  ).not.toEqual(personalize(draw, p).plan);
});
it("has unique local images and complete instructions", () => {
  const images = import.meta.glob("/public/exercises/*.webp");
  expect(catalog).toHaveLength(90);
  const photos = catalog.map((e) => guides[e.name].photo);
  expect(new Set(photos).size).toBe(90);
  for (const e of catalog) {
    expect(images["/public/exercises/" + guides[e.name].photo]).toBeDefined();
    expect(guides[e.name].tip.length).toBeGreaterThan(30);
  }
});
const equipped = {
  ...p,
  gear: choices.gear,
  dumbbells: [1, 2.5],
  bands: ["Лёгкое"],
  ankles: [0.5],
};
it("requires all gear, respects restrictions and cues changes of side", () => {
  for (const move of additions) {
    expect(allowed(move.name, equipped)).toBe(true);
    for (const key of move.gear)
      expect(
        allowed(move.name, {
          ...equipped,
          gear: choices.gear.filter((g) => g !== equipment[key]),
        }),
      ).toBe(false);
    if (move.flags.includes("side"))
      expect(
        sequence([catalog.find((e) => e.name === move.name)!])[1].side,
      ).toBe(true);
    if (
      move.flags.some((f) => ["jump", "wrist", "squat"].includes(f)) ||
      move.gear.includes("mat")
    )
      expect(allowed(move.name, { ...equipped, limits: choices.limits })).toBe(
        false,
      );
  }
  expect(
    allowed("Тяга гантелей в наклоне", { ...equipped, dumbbells: [10] }),
  ).toBe(false);
  expect(
    allowed("Разведение резинки", { ...equipped, bands: ["Сильное"] }),
  ).toBe(false);
});
it("selects light available weights, previews rest days and rotates priorities", () => {
  expect(personalize(seed, { ...p, days: ["Ср"] })).toMatchObject({
    restDay: true,
    next: "Ср",
  });
  const settings = {
    ...equipped,
    days: ["Пн"],
    goals: ["Укрепить мышцы"],
    focus: ["Грудь", "Икры"],
  };
  const week = [seed.date, "2026-12-21"].map((date) =>
    personalize({ ...seed, date }, settings),
  );
  expect(new Set(week.map((day) => day.targets[0]))).toEqual(
    new Set(settings.focus),
  );
  expect(JSON.stringify(week)).toContain("Гантели по 1 кг");
  expect(JSON.stringify(week)).not.toContain("2,5 кг");
});
it("covers the weekday split and groups consecutive sets", () => {
  const targets = [
    ["Ягодицы", "Квадрицепсы"],
    ["Спина", "Плечи", "Руки"],
    ["Кор"],
    ["Ягодицы", "Задняя поверхность бедра"],
    [],
  ];
  targets.forEach((want, i) => {
    const day = personalize({ ...seed, date: "2026-12-" + (14 + i) }, p);
    expect(day.targets).toEqual(want);
    expect(day.missed).toEqual([]);
    expect(day.names.length).toBeGreaterThanOrEqual(3);
    const list = day.plan.blocks[1].exercises;
    expect(list.filter((e, i) => e.name !== list[i - 1]?.name)).toHaveLength(
      day.names.length,
    );
  });
});
it("показывает в списке только инвентарь", () => {
  expect(equipmentLabel("Птица-собака", equipped)).toBe("Коврик");
  expect(equipmentLabel("Удержание гантели сбоку", equipped)).toBe(
    "Гантель 1 кг",
  );
  expect(equipmentLabel("Румынская тяга", equipped)).toBe("Гантели по 1 кг");
  expect(equipmentLabel("Жим гантелей лёжа", equipped)).toBe(
    "Коврик · Гантели по 1 кг",
  );
  expect(equipmentLabel("Мост на фитболе", equipped)).toBe("Коврик · Фитбол");
  expect(equipmentLabel("Разведение резинки", equipped)).toBe("Лёгкая резинка");
  expect(equipmentLabel("Приседания")).toBe("");
  expect(equipmentLabel("Приседания", equipped)).toBe(
    "Гантель 1 кг (по желанию)",
  );
});
it("warms up top to bottom without breaks and finishes with breathing", () => {
  for (const profile of [undefined, p, { ...p, limits: ["Только стоя"] }]) {
    const blocks = personalize(seed, profile).plan.blocks;
    expect(blocks.map((b) => b.stage)).toEqual([
      "Разминка",
      "Силовой блок",
      "Заминка",
    ]);
    const warm = blocks[0].exercises;
    expect(warm[0].name).toBe("Мягкие повороты головы");
    expect([catalog[24].name, catalog[25].name]).toContain(warm[5].name);
    expect(
      sequence(warm)
        .slice(1)
        .map((x) => [x.kind, x.seconds]),
    ).toEqual(Array(10).fill(["work", 30]));
    expect(blocks[2].exercises.at(-1)?.name).toBe(
      profile?.limits.length ? "Спокойное дыхание стоя" : "Дыхание животом",
    );
  }
});
it("finishes strength on the mat without returning to standing between sets", () => {
  const { plan } = personalize(seed, { ...p, focus: ["Кор"] });
  const floor = plan.blocks[1].exercises.map((e) =>
    equipmentLabel(e.name, p).includes("Коврик"),
  );
  expect(floor).toContain(true);
  expect(floor.slice(floor.indexOf(true)).every(Boolean)).toBe(true);
  const positions = plan.blocks[2].exercises.map((e) =>
    Number(equipmentLabel(e.name, p).includes("Коврик")),
  );
  expect(positions).toEqual([...positions].sort());
});
it("avoids the previous strength block even with the same draw after a weekend", () => {
  for (const profile of [
    p,
    equipped,
    { ...p, gear: [], limits: choices.limits },
  ]) {
    let recent: string[] = [];
    for (let i = 0; i < 7; i++) {
      const day = personalize(
        { ...seed, date: "2026-12-" + (14 + i) },
        profile,
        0,
        recent,
      );
      expect(day.names.length).toBeGreaterThan(0);
      expect(day.names.some((name) => recent.includes(name))).toBe(false);
      expect(day.names.every((name) => allowed(name, profile))).toBe(true);
      recent = day.names;
    }
  }
});
it("keeps a safe fallback when all allowed variants appeared before", () => {
  const settings = { ...p, gear: [], limits: choices.limits };
  const day = personalize(
    seed,
    settings,
    0,
    catalog.map((ex) => ex.name),
  );
  expect(day.names.length).toBeGreaterThan(0);
  expect(day.names.every((name) => allowed(name, settings))).toBe(true);
});

it("matches stretches to strength work and leaves five seconds between them", () => {
  for (const [ids, expected] of [
    [[11], [15, 78, 89]],
    [[12], [87, 88]],
    [[14], [17]],
    [[10], [79, 87]],
  ] as const) {
    const end = cooldown(
      ids.map((i) => catalog[i]),
      { ...p, gear: [] },
      270,
    );
    expect(new Set(end.slice(0, -1).map((e) => e.name))).toEqual(
      new Set(expected.map((i) => catalog[i].name)),
    );
    expect(end.at(-1)).toBe(catalog[86]);
    expect(
      sequence(end, 60)
        .filter((x) => x.kind === "rest")
        .map((x) => x.seconds),
    ).toEqual(Array(end.length - 1).fill(5));
  }
});
it("excludes the displayed block as well as the completed one on shuffle", () => {
  const draw = generate(seed.date, undefined, () => 0);
  const last = ["Выпады назад", "Отжимания от стены"];
  const shown = ["Приседания", "Тяга гантелей в наклоне", "Мёртвый жук"];
  const { names } = personalize(draw, equipped, 0, last, shown);
  expect(names.length).toBeGreaterThanOrEqual(3);
  expect(names.filter((n) => [...shown, ...last].includes(n))).toEqual([]);
});
it("stretches thighs, glutes, back and torso after squats, rows and dead bugs", () => {
  const sets = ["Приседания", "Тяга гантелей в наклоне", "Мёртвый жук"].map(
    (name) => catalog.find((e) => e.name === name)!,
  );
  const end = cooldown(sets, equipped, 260);
  expect(end.map((e) => e.name)).toEqual(
    expect.arrayContaining([
      "Растяжка передней поверхности бедра",
      "Наклоны в стороны",
      "Поза ребёнка",
    ]),
  );
  expect(end.map((e) => e.name)).not.toContain("Растяжка трицепса");
  expect(end.every((e) => ![76, 77].includes(catalog.indexOf(e)))).toBe(true);
  expect(end.at(-1)).toBe(catalog[18]);
});

it("varies mobility on shuffle but keeps a saved draw stable", () => {
  const draw = generate(seed.date, undefined, () => 0);
  const next = generate(seed.date, draw, () => 0);
  const first = (d: typeof draw) =>
    personalize(d, p).plan.blocks[0].exercises.slice(0, 6);
  expect(first(draw)).toEqual(first(draw));
  expect(first(next)).not.toEqual(first(draw));
});
it("prepares the movements in the actual strength block without weights or rep targets", () => {
  for (let variant = 0; variant < 5; variant++) {
    const profile = { ...p, limits: choices.limits, gear: [] };
    const prep = (ids: number[]) => {
      const list = warmup(
        ids.map((i) => catalog[i]),
        profile,
        variant,
      );
      expect(new Set(list.map((e) => e.name)).size).toBe(10);
      expect(
        list.every(
          (e) =>
            allowed(e.name, profile) &&
            !equipmentLabel(e.name) &&
            e.stage === "Разминка" &&
            e.seconds === 30 &&
            !e.reps,
        ),
      ).toBe(true);
      return list.slice(6).map((e) => e.name);
    };
    expect(prep([10, 12])).toEqual(
      expect.arrayContaining(["Махи ногой в сторону", "Полуприсед"]),
    );
    expect(prep([56, 69])).toEqual(
      expect.arrayContaining([
        "Сведение лопаток",
        "Колено к противоположному локтю",
      ]),
    );
  }
});
