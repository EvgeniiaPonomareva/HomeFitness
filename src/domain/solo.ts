export type Target = { sets: number; reps: number; rest: number; base: number };
export type Program = Target & {
  actual: number[];
  version: number;
  maximum?: number;
};
export type Programs = Record<number, Program>;
function within(value: number, min: number, max: number) {
  return Number.isInteger(value) && value >= min && value <= max;
}
export function validProgram(p: Program) {
  return (
    !!p &&
    Object.keys(p).length === (Object.hasOwn(p, "maximum") ? 7 : 6) &&
    (!Object.hasOwn(p, "maximum") || within(p.maximum!, 1, 3600)) &&
    within(p.sets, 1, 10) &&
    within(p.reps, 1, p.maximum ?? 100) &&
    within(p.rest, 0, 300) &&
    within(p.base, 1, p.reps) &&
    p.reps <= p.base + 2 &&
    Array.isArray(p.actual) &&
    within(p.actual.length, p.maximum ? 0 : 1, 10) &&
    p.actual.every((x) => within(x, 1, p.maximum ?? 100)) &&
    within(p.version, 1, 2147483647)
  );
}
export function achieved(t: Target, actual: number[]) {
  return actual.length === t.sets && actual.every((x) => x >= t.reps);
}
export function latest(a: Programs, b: Programs) {
  const result = { ...a };
  for (const [key, p] of Object.entries(b)) {
    if (validProgram(p) && (!result[+key] || result[+key].version <= p.version))
      result[+key] = p;
  }
  return result;
}
