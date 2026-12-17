export const choices = {
  goals: [
    "Поддерживать форму",
    "Укрепить мышцы",
    "Повысить выносливость",
    "Развить гибкость",
    "Улучшить мобильность",
    "Больше двигаться",
    "Снизить вес",
  ],
  level: ["Начальный", "Базовый", "Средний", "Продвинутый"],
  days: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
  focus: [
    "Ягодицы",
    "Квадрицепсы",
    "Задняя поверхность бедра",
    "Кор",
    "Спина",
    "Плечи",
    "Руки",
    "Грудь",
    "Икры",
  ],
  gear: [
    "Гантели",
    "Резинки",
    "Коврик",
    "Массажный ролл",
    "Фитбол",
    "Утяжелители",
    "Скакалка",
    "Гиря",
    "Степ-платформа",
    "Турник",
  ],
  bands: ["Лёгкое", "Среднее", "Сильное", "Очень сильное"],
  limits: [
    "Без прыжков",
    "Без бега",
    "Без опоры на запястья",
    "Без глубоких приседаний",
    "Без упражнений лёжа",
    "Только стоя",
  ],
};
export type Profile = {
  soloId?: number | null;
  goals: string[];
  level: string;
  days: string[];
  minutes: number;
  focus: string[];
  gear: string[];
  bands: string[];
  dumbbells: number[];
  ankles: number[];
  limits: string[];
  rest: number;
  sound: boolean;
};
export const initial: Profile = {
  goals: [],
  level: "",
  days: [],
  minutes: 30,
  focus: [],
  gear: [],
  bands: [],
  dumbbells: [],
  ankles: [],
  limits: [],
  rest: 15,
  sound: true,
};
export const rests = [10, 15, 20, 30, 45, 60];
export function withGear(p: Profile, gear: string[]): Profile {
  return {
    ...p,
    gear,
    dumbbells: gear.includes("Гантели") ? p.dumbbells : [],
    ankles: gear.includes("Утяжелители") ? p.ankles : [],
    bands: gear.includes("Резинки") ? p.bands : [],
  };
}
export const weightOK = (n: number) =>
  Number.isFinite(n) && n >= 0.1 && n <= 100 && Number(n.toFixed(2)) === n;
export function problem(p: Profile, step: number) {
  if (step === 0 && (!p.goals.length || !choices.level.includes(p.level)))
    return "Выбери цель и уровень подготовки.";
  if (step === 1) {
    if (!p.days.length) return "Выбери хотя бы один день.";
    if (!Number.isInteger(p.minutes) || p.minutes < 10 || p.minutes > 120)
      return "Укажи от 10 до 120 минут целым числом.";
  }
  if (step === 3) {
    if (p.gear.includes("Гантели") !== !!p.dumbbells.length)
      return "Укажи вес гантелей.";
    if (p.gear.includes("Утяжелители") !== !!p.ankles.length)
      return "Укажи вес утяжелителей.";
    if (p.gear.includes("Резинки") !== !!p.bands.length)
      return "Выбери сопротивление резинок.";
  }
  return "";
}
export function validProfile(value: unknown): value is Profile {
  if (!value || typeof value !== "object") return false;
  const p = value as Profile;
  if (
    Object.keys(p).some(
      (key) => key !== "soloId" && !Object.hasOwn(initial, key),
    ) ||
    (Object.hasOwn(p, "soloId") &&
      p.soloId !== null &&
      (typeof p.soloId !== "number" ||
        !Number.isInteger(p.soloId) ||
        p.soloId < 0 ||
        p.soloId >= 85)) ||
    !Object.keys(initial).every((key) => Object.hasOwn(p, key))
  )
    return false;
  for (const key of [
    "goals",
    "days",
    "focus",
    "gear",
    "bands",
    "limits",
  ] as const) {
    const a = p[key];
    if (
      !Array.isArray(a) ||
      new Set(a).size !== a.length ||
      !a.every((x) => choices[key].includes(x))
    )
      return false;
  }
  for (const a of [p.dumbbells, p.ankles]) {
    if (
      !Array.isArray(a) ||
      a.length > 30 ||
      a.length !== new Set(a).size ||
      !a.every((n) => typeof n === "number" && weightOK(n))
    )
      return false;
  }
  return (
    typeof p.sound === "boolean" &&
    rests.includes(p.rest) &&
    ![0, 1, 3].some((step) => problem(p, step))
  );
}
