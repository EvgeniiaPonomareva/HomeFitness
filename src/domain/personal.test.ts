import { it, expect } from "vitest";
import { generate, validPlan } from "./workout";
import { initial, choices, rests } from "./profile";
import { allowed, personalize, equipmentLabel } from "./personal";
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
        const { plan } = personalize(seed, { ...p, level, minutes, rest });
        expect(validPlan(plan, seed.date, true)).toBe(true);
        const all = plan.blocks.flatMap((b) => b.exercises);
        const phases = sequence(all, rest);
        expect(
          plan.blocks.map((b) =>
            phases
              .filter((x) => all[x.index].stage === b.stage)
              .reduce((a, x) => a + x.seconds, 0),
          ),
        ).toEqual([10, 20, 20, 10].map((n) => n * minutes));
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
  expect(catalog).toHaveLength(85);
  const photos = catalog.map((e) => guides[e.name].photo);
  expect(new Set(photos).size).toBe(85);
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
it("covers the weekday split and alternates exercises between sets", () => {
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
    expect(day.names.length).toBe(3);
    const list = day.plan.blocks[2].exercises;
    expect(list.every((e, i) => e.name !== list[i - 1]?.name)).toBe(true);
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
