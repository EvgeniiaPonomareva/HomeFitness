import { byName } from "./moves";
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
  return done > 0 && (rating !== 1 || done === total);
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
  const base = Math.max(1, Math.floor(seconds / 5));
  const count = Math.max(1, Math.min(Math.floor(seconds / 3), base + step));
  return "До " + count + " повт." + suffix + ". Затем отдых.";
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
              hint: [ex.hint, target(ex, step)].filter(Boolean).join(" · "),
            })),
          },
    ),
  };
}
