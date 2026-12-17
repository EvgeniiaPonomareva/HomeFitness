import { byName } from "./moves";
import { choices, type Profile } from "./profile";
import { repetitions, type Rating } from "./progress";
import { achieved, type Program, type Target } from "./solo";
import type { Exercise } from "./workout";

// For timed exercises the existing integer target stores seconds per side.
// Keep the cloud payload compatible and leave the exercise IDs unchanged.
export function prescription(ex: Exercise, profile: Profile, saved?: Program) {
  const level = Math.max(0, choices.level.indexOf(profile.level));
  const move = byName.get(ex.name);
  const side =
    !!move?.flags.includes("side") ||
    ["Растяжка плеч", "Растяжка икр"].includes(ex.name);
  const timed = repetitions(ex, 0) === undefined;
  const mobility = ex.stage !== "Силовой блок";
  const hang = ex.name === "Активный вис";
  const demanding =
    hang ||
    [
      "Отжимания от пола",
      "Отжимания с узкой постановкой рук",
      "Отжимания с широкой постановкой рук",
    ].includes(ex.name);
  const loaded = move?.gear.some((g) =>
    ["db", "bell", "band", "ankle"].includes(g),
  );
  const unilateral =
    side || ["Выпады назад", "Птица-собака", "Мёртвый жук"].includes(ex.name);
  const endurance = profile.goals.includes("Повысить выносливость");
  const start = mobility
    ? [20, 25, 30, 35]
    : hang
      ? [5, 5, 8, 10]
      : timed
        ? [8, 12, 15, 20]
        : demanding
          ? [2, 4, 6, 8]
          : unilateral
            ? [4, 5, 6, 8]
            : loaded
              ? [5, 6, 8, 10]
              : [6, 8, 10, 12];
  const rest = mobility ? 30 : demanding ? 90 : loaded ? 75 : 60;
  const ceiling = mobility
    ? 45
    : hang
      ? 20
      : timed
        ? 30
        : demanding || unilateral
          ? 10
          : endurance
            ? 15
            : 12;
  const maxSets = mobility ? 2 : level < 2 ? 3 : 4;
  const minimum = timed ? 5 : 1;
  const reps = Math.max(
    minimum,
    Math.min(ceiling, saved?.reps ?? start[level]),
  );
  const target: Target = {
    sets: Math.min(maxSets, saved?.sets ?? (mobility ? 1 : level < 2 ? 2 : 3)),
    reps,
    base: reps,
    rest: Math.max(rest, Math.min(rest + 30, saved?.rest ?? rest)),
  };
  return { target, side, timed, ceiling, maxSets, minimum, rest };
}
export type Prescription = ReturnType<typeof prescription>;
export function adjust(
  plan: Prescription,
  actual: number[],
  rating: Rating,
): Target {
  const { target: t, minimum, maxSets, ceiling, timed } = plan;
  let { sets, reps, rest } = t;
  const step = timed ? (reps < 15 ? 2 : 5) : 1;
  if (rating === -1) {
    rest = Math.min(plan.rest + 30, rest + 15);
    if (reps > minimum)
      reps = Math.max(minimum, reps - Math.max(step, Math.ceil(reps * 0.15)));
    else sets = Math.max(1, sets - 1);
  } else if (rating === 1 && achieved(t, actual)) {
    if (rest > plan.rest) rest -= Math.min(15, rest - plan.rest);
    else if (reps < ceiling) reps = Math.min(ceiling, reps + step);
    else if (sets < maxSets) {
      // Redistribute the existing volume before adding another full set.
      reps = Math.ceil((sets * reps + 1) / (sets + 1));
      sets++;
    }
  }
  return { sets, reps, rest, base: reps };
}
export function dose(plan: Prescription) {
  const { target, side, timed } = plan;
  return (
    target.reps + (timed ? " сек" : " повт.") + (side ? " на сторону" : "")
  );
}
