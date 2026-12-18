import { prescribe } from "./progress";
import type { DailyWorkout, Exercise } from "./workout";

export type Draft = { blocks: DailyWorkout["blocks"]; selected: boolean[] };
export type Edits = {
  replaced?: string[];
  avoid?: string[];
  daily?: DailyWorkout;
  draft?: Draft;
};
export function move(list: Exercise[], from: number, to: number) {
  if (!list[from] || !list[to] || from === to) return list;
  const next = list.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
export function append(
  plan: DailyWorkout,
  index: number,
  ex: Exercise,
  step: number,
) {
  const stage = plan.blocks[index].stage;
  const item = {
    ...ex,
    stage,
    seconds: stage === "Разминка" ? 30 : ex.seconds,
  };
  const added = prescribe(
    { date: plan.date, blocks: [{ stage, exercises: [item] }] },
    step,
  ).blocks[0].exercises[0];
  return {
    ...plan,
    blocks: plan.blocks.map((b, i) =>
      i === index ? { ...b, exercises: [...b.exercises, added] } : b,
    ),
  };
}
