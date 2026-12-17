export type Target = { sets: number; reps: number; rest: number; base: number };
export type Program = Target & { actual: number[]; version: number };
export type Programs = Record<number, Program>;
export const initial: Target = { sets: 3, reps: 10, rest: 30, base: 10 };
function within(value: number, min: number, max: number) {
  return Number.isInteger(value) && value >= min && value <= max;
}
export function validProgram(p: Program) {
  return (
    !!p &&
    Object.keys(p).length === 6 &&
    within(p.sets, 1, 10) &&
    within(p.reps, 1, 100) &&
    within(p.rest, 0, 300) &&
    within(p.base, 1, p.reps) &&
    p.reps <= p.base + 2 &&
    Array.isArray(p.actual) &&
    within(p.actual.length, 1, 10) &&
    p.actual.every((x) => within(x, 1, 100)) &&
    within(p.version, 1, 2147483647)
  );
}
export function achieved(t: Target, actual: number[]) {
  return actual.length === t.sets && actual.every((x) => x >= t.reps);
}
export function nextTarget(
  t: Target,
  actual: number[],
  rating: number,
): Target {
  const { sets, reps, base } = t;
  if (rating === 1 && achieved(t, actual)) {
    if (reps < Math.min(100, base + 2)) return { ...t, reps: reps + 1 };
    if (sets < 10)
      return {
        ...t,
        sets: sets + 1,
        reps: Math.max(base, Math.floor((sets * reps) / (sets + 1)) + 1),
      };
  }
  if (rating === -1) {
    if (reps > 1)
      return { ...t, reps: reps - 1, base: Math.min(base, reps - 1) };
    return { ...t, sets: Math.max(1, sets - 1) };
  }
  return t;
}
export function latest(a: Programs, b: Programs) {
  const result = { ...a };
  for (const [key, p] of Object.entries(b)) {
    if (validProgram(p) && (!result[+key] || result[+key].version <= p.version))
      result[+key] = p;
  }
  return result;
}
