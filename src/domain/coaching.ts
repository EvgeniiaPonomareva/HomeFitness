import { byName, alternates, repLabel } from "./moves";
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
  const rest = mobility ? 30 : demanding ? 90 : loaded ? 75 : 60;
  const maxSets = mobility ? 2 : level < 2 ? 3 : 4;
  const maximum = saved?.maximum;
  const paired = alternates(ex.name) && !!maximum && maximum >= 2;
  const minimum = paired ? 2 : 1;
  const ceiling = paired ? Math.floor(maximum / 2) * 2 : (maximum ?? 1);
  // Untested profiles and old hand-entered plans start with one assessment.
  const reps = maximum
    ? Math.max(minimum, Math.min(ceiling, saved!.reps))
    : minimum;
  const target: Target = {
    sets: maximum ? Math.min(maxSets, saved!.sets) : 1,
    reps: paired ? reps - (reps % 2) : reps,
    base: paired ? reps - (reps % 2) : reps,
    rest: maximum ? Math.max(rest, Math.min(rest + 30, saved!.rest)) : rest,
  };
  return {
    target,
    alternating: alternates(ex.name),
    name: ex.name,
    side,
    timed,
    ceiling,
    maxSets,
    minimum,
    rest,
    maximum,
    mobility,
  };
}
export function assess(
  plan: Prescription,
  maximum: number,
  version: number,
): Program {
  if (
    !Number.isInteger(maximum) ||
    maximum < 1 ||
    maximum > (plan.timed ? 3600 : 1000)
  )
    throw new RangeError("Некорректный результат");
  const low = plan.timed ? 10 : 4;
  const high = plan.timed ? 45 : 15;
  const sets = plan.mobility || maximum < low ? 1 : maximum < high ? 2 : 3;
  const reps = Math.max(1, Math.floor(maximum * 0.75));
  return {
    maximum,
    sets: Math.min(plan.maxSets, sets),
    reps,
    base: reps,
    rest: plan.rest,
    actual: [],
    version: version + 1,
  };
}
export type Prescription = ReturnType<typeof prescription>;
export function adjust(
  plan: Prescription,
  actual: number[],
  rating: Rating,
): Target {
  const { target: t, minimum, maxSets, ceiling, timed } = plan;
  let { sets, reps, rest } = t;
  const step = timed ? (reps < 15 ? 2 : 5) : minimum;
  if (rating === -1) {
    rest = Math.min(plan.rest + 30, rest + 15);
    if (reps > minimum)
      reps = Math.max(minimum, reps - Math.max(step, Math.ceil(reps * 0.15)));
    else sets = Math.max(1, sets - 1);
  } else if (rating === 1 && achieved(t, actual)) {
    if (rest > plan.rest) rest -= Math.min(15, rest - plan.rest);
    else if (
      sets < maxSets &&
      reps >= Math.max(1, Math.floor(ceiling * 0.75))
    ) {
      // Redistribute the existing volume before adding another full set.
      reps = Math.ceil((sets * reps + 1) / (sets + 1));
      sets++;
    } else if (reps < ceiling) reps = Math.min(ceiling, reps + step);
  }
  if (plan.alternating) reps = Math.max(minimum, reps - (reps % 2));
  return { sets, reps, rest, base: reps };
}
export function dose(plan: Prescription) {
  const { target, side, timed } = plan;
  if (plan.alternating && !timed) return repLabel(plan.name, target.reps);
  return (
    target.reps + (timed ? " сек" : " повт.") + (side ? " на сторону" : "")
  );
}
