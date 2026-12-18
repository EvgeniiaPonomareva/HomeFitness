import { byName } from "./moves";
import type { Exercise } from "./workout";
export type Phase = {
  kind: "ready" | "work" | "rest";
  index: number;
  seconds: number;
  side: boolean;
  manual?: boolean;
};
export const cooldownRest = 5;
export function sequence(list: Exercise[], rest = 15): Phase[] {
  const phases: Phase[] = [];
  list.forEach((ex, index) => {
    if (!index || ex.stage !== "Разминка")
      phases.push({
        kind: index ? "rest" : "ready",
        index,
        seconds: !index
          ? 5
          : list[index - 1].stage === ex.stage
            ? ex.stage === "Заминка"
              ? cooldownRest
              : rest
            : Math.max(30, rest),
        side: false,
      });
    phases.push({
      kind: "work",
      index,
      seconds: ex.seconds,
      manual: !!ex.reps,
      side:
        byName.get(ex.name)?.flags.includes("side") ||
        ["Растяжка плеч", "Растяжка икр"].includes(ex.name),
    });
  });
  return phases;
}
export function clock(seconds: number) {
  const n = Math.max(0, Math.ceil(seconds));
  return [Math.floor(n / 60), n % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
export interface Timer {
  step: number;
  offset: number;
  elapsed: number;
  since: number | null;
  done: number[];
}
export function start(now: number): Timer {
  return { step: 0, offset: 0, elapsed: 0, since: now, done: [] };
}
export function advance(phases: Phase[], timer: Timer, now: number): Timer {
  if (timer.since === null || now <= timer.since) return timer;
  let { step, offset, elapsed, done } = timer;
  let delta = now - timer.since;
  while (delta > 0 && step < phases.length) {
    const p = phases[step];
    if (p.manual) {
      elapsed += delta;
      break;
    }
    const duration = p.seconds * 1000;
    const part = Math.min(duration - offset, delta);
    elapsed += part;
    offset += part;
    delta -= part;
    if (offset < duration) break;
    if (p.kind === "work" && !done.includes(p.index)) done = [...done, p.index];
    step++;
    offset = 0;
  }
  return {
    step,
    offset,
    elapsed,
    done,
    since: step === phases.length ? null : now,
  };
}
export type Action =
  "pause" | "resume" | "back" | "repeat" | "next" | "finish" | "complete";
export function change(
  phases: Phase[],
  timer: Timer,
  now: number,
  action: Action,
): Timer {
  const state = advance(phases, timer, now);
  const p = phases[state.step];
  if (!p) return state;
  if (action === "pause") return { ...state, since: null };
  if (action === "resume") return { ...state, since: now };
  if (action === "complete") {
    if (!p.manual || state.since === null || state.step !== timer.step)
      return state;
    if (!state.done.includes(p.index)) state.done = [...state.done, p.index];
  }
  const workAt = (index: number) => {
    const i = phases.findIndex((x) => x.kind === "work" && x.index === index);
    return i < 0 ? phases.length : i;
  };
  const step =
    action === "finish"
      ? phases.length
      : action === "back"
        ? workAt(Math.max(0, p.index - 1))
        : action === "repeat"
          ? workAt(p.index)
          : action === "complete"
            ? state.step + 1
            : workAt(p.index + Number(p.kind === "work"));
  return {
    ...state,
    step,
    offset: 0,
    since: step === phases.length ? null : state.since,
  };
}
export function remaining(phases: Phase[], timer: Timer) {
  return (
    phases.slice(timer.step).reduce((sum, p) => sum + p.seconds, 0) -
    timer.offset / 1000
  );
}
export function cue(phases: Phase[], before: Timer, after: Timer) {
  const p = phases[after.step];
  if (!p) return before.step !== after.step ? "end" : null;
  if (before.step !== after.step) return p.kind === "work" ? "start" : "rest";
  if (p.manual) return null;
  if (
    p.side &&
    before.offset < p.seconds * 500 &&
    after.offset >= p.seconds * 500
  )
    return "side";
  const left = Math.ceil(p.seconds - after.offset / 1000);
  return left <= 3 && left !== Math.ceil(p.seconds - before.offset / 1000)
    ? "tick"
    : null;
}
