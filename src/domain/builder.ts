import type { Exercise } from "./workout";
export const workTime = (list: Exercise[]) =>
  list.reduce((sum, e) => sum + e.seconds, 0);
export function distribute(list: Exercise[], seconds: number) {
  const n = list.length;
  if (!n || !Number.isInteger(seconds) || seconds < n || seconds > 120 * n)
    return null;
  return list.map((ex, i) => ({
    ...ex,
    seconds: Math.floor(seconds / n) + Number(i < seconds % n),
  }));
}
