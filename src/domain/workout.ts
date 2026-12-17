import { additions } from "./moves";
// The four-stage seed is retained for existing cloud draws only.
export const stages = [
  "Разминка",
  "Зарядка",
  "Силовой блок",
  "Заминка",
] as const;
type Stage = (typeof stages)[number];
export interface Exercise {
  name: string;
  stage: Stage;
  seconds: number;
  hint?: string;
  reps?: number;
}
export interface DailyWorkout {
  date: string;
  blocks: { stage: Stage; exercises: Exercise[] }[];
}

function group(stage: Stage, seconds: number, names: string[]): Exercise[] {
  return names.map((name) => ({ name, stage, seconds }));
}
// The cloud protocol stores a daily draw of legacy IDs 0–19.
const draw = [
  ...group("Разминка", 45, [
    "Круги плечами",
    "Ходьба на месте",
    "Вращения тазом",
    "Повороты корпуса",
    "Махи руками",
  ]),
  ...group("Зарядка", 60, [
    "Шаги в сторону",
    "Подъёмы коленей",
    "Захлёсты голени",
    "Шаги с хлопком",
    "Приставной шаг",
  ]),
  ...group("Силовой блок", 60, [
    "Приседания",
    "Отжимания от стены",
    "Ягодичный мост",
    "Выпады назад",
    "Подъёмы на носки",
  ]),
  ...group("Заминка", 45, [
    "Растяжка плеч",
    "Наклоны в стороны",
    "Растяжка икр",
    "Дыхание животом",
    "Поза ребёнка",
  ]),
];

// Solo progress uses stable catalog indices. Append new exercises and update the server range.
export const catalog: Exercise[] = [
  ...draw,
  ...additions.map(({ name, stage }) => ({
    name,
    stage: stages[stage],
    seconds: stage === 0 || stage === 3 ? 45 : 60,
  })),
];
export function generate(
  date: string,
  previous?: DailyWorkout,
  random = Math.random,
): DailyWorkout {
  return {
    date,
    blocks: stages.map((stage, index) => {
      const pool = draw.filter((ex) => ex.stage === stage);
      const exercises = Array.from(
        { length: 4 },
        () => pool.splice(Math.floor(random() * pool.length), 1)[0],
      );
      // Guarantee a change in composition even if the same four were drawn.
      const old = previous?.blocks[index].exercises;
      if (
        old &&
        exercises.every((ex) => old.some((item) => item.name === ex.name))
      )
        exercises[0] = pool[0];
      return { stage, exercises };
    }),
  };
}
export function duration(exercises: Exercise[]) {
  return exercises.reduce((sum, ex) => sum + ex.seconds, 0) / 60;
}
export function loadWorkout(date: string): DailyWorkout {
  try {
    const saved = JSON.parse(
      localStorage.getItem("workout") ?? "null",
    ) as DailyWorkout | null;
    if (validPlan(saved, date)) return saved;
  } catch {
    /* Storage may be disabled or damaged. */
  }
  return generate(date);
}

export function validPlan(
  value: unknown,
  date: string,
  session = false,
): value is DailyWorkout {
  const saved = value as DailyWorkout | null;
  try {
    return (
      saved?.date === date &&
      (session
        ? saved.blocks.length >= 1 && saved.blocks.length <= 4
        : saved.blocks.length === 4) &&
      saved.blocks.every(
        (block, i) =>
          (session
            ? stages.includes(block.stage) &&
              (i === 0 ||
                stages.indexOf(block.stage) >
                  stages.indexOf(saved.blocks[i - 1].stage))
            : block.stage === stages[i]) &&
          (session
            ? block.exercises.length > 0 && block.exercises.length <= 100
            : block.exercises.length === 4) &&
          block.exercises.every((ex) =>
            (session ? catalog : draw).some(
              (item) =>
                item.name === ex.name &&
                (session || item.stage === block.stage) &&
                ex.stage === block.stage &&
                (ex.hint === undefined || typeof ex.hint === "string") &&
                (session
                  ? Number.isInteger(ex.seconds) &&
                    ex.seconds > 0 &&
                    ex.seconds <= 120
                  : item.seconds === ex.seconds),
            ),
          ),
      )
    );
  } catch {
    return false;
  }
}
