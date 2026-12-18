import { byName, alternates, repLabel, shownReps } from "./moves";
import type { DailyWorkout, Exercise } from "./workout";
export type Rating = -1 | 0 | 1;
export type Ratings = Record<string, Rating>;
export function loadStep(ratings: Ratings, before: string) {
  let step = 0;
  for (const day of Object.keys(ratings).sort()) {
    if (day >= before) break;
    const rating = ratings[day];
    if ([-1, 0, 1].includes(rating))
      step = Math.max(-2, Math.min(4, step + rating));
  }
  return step;
}
export function canRate(rating: Rating, done: number, total: number) {
  return done > 0 && done <= total && [-1, 0, 1].includes(rating);
}
export function nextWeight(weights: number[], step: number) {
  const min = Math.min(...weights);
  const next = Math.min(...weights.filter((v) => v > min));
  return step >= 3 && next <= Math.min(2.5, min * 1.25) ? next : min;
}
const holds = [
  "Планка на предплечьях",
  "Удержание гантели сбоку",
  "Активный вис",
  "Удержание рук в стороны",
  "Сжатие ладоней",
];
export function target(ex: Exercise, step: number) {
  const side = byName.get(ex.name)?.flags.includes("side");
  const seconds = Math.floor(ex.seconds / (side ? 2 : 1));
  const suffix = side ? " на сторону" : "";
  if (holds.includes(ex.name))
    return (
      "Удержание до " +
      Math.min(seconds, 8 + step * 2) +
      " с" +
      suffix +
      ". Затем отдых."
    );
  if (alternates(ex.name))
    return "До " + repLabel(ex.name, repetitions(ex, step)!) + ".";
  return "До " + repetitions(ex, step) + " повт." + suffix + ".";
}
export function repetitions(ex: Exercise, step: number) {
  if (ex.stage !== "Силовой блок" || holds.includes(ex.name)) return undefined;
  const side = byName.get(ex.name)?.flags.includes("side");
  const seconds = ex.seconds / (side ? 2 : 1);
  const count = Math.max(
    1,
    Math.min(15, Math.floor(seconds / 3), Math.floor(seconds / 5) + step),
  );
  return alternates(ex.name) ? 2 * shownReps(ex.name, count) : count;
}
export function prescribe(plan: DailyWorkout, step: number): DailyWorkout {
  return {
    ...plan,
    blocks: plan.blocks.map((b) =>
      b.stage !== "Силовой блок"
        ? b
        : {
            ...b,
            exercises: b.exercises.map((ex) => ({
              ...ex,
              reps: repetitions(ex, step),
              seconds: holds.includes(ex.name)
                ? Math.min(
                    ex.seconds,
                    (8 + step * 2) *
                      (byName.get(ex.name)?.flags.includes("side") ? 2 : 1),
                  )
                : ex.seconds,
            })),
          },
    ),
  };
}
