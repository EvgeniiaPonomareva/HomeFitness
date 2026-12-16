import { expect, it } from "vitest";
import { generate } from "./workout";
import {
  sequence,
  clock,
  remaining,
  start,
  change,
  advance,
  cue,
} from "./timer";
const phases = sequence(
  generate("2026-04-01").blocks.flatMap((b) => b.exercises),
);
const initial = start(0);
const at = (ms: number) => advance(phases, initial, ms);
it("включает подготовку, 12 пауз и три перехода", () => {
  expect(clock(remaining(phases, initial))).toBe("18:35");
  expect(
    phases.filter((p) => p.kind === "rest" && p.seconds === 15),
  ).toHaveLength(12);
  expect(
    phases.filter((p) => p.kind === "rest" && p.seconds === 30),
  ).toHaveLength(3);
});
it("догоняет реальное время без накопления тиков", () => {
  expect(at(5000).step).toBe(1);
  expect(at(50000).step).toBe(2);
  expect(at(65001)).toMatchObject({ step: 3, offset: 1, done: [0] });
  expect(at(230000)).toMatchObject({ step: 8, offset: 0 });
  expect(at(1200000).done).toHaveLength(16);
  expect(at(1200000).elapsed).toBe(1115000);
  expect(remaining(phases, at(1200000))).toBe(0);
});
it("исключает паузу из обоих таймеров", () => {
  const paused = change(phases, initial, 7777, "pause");
  expect(advance(phases, paused, 90000)).toEqual(paused);
  const resumed = change(phases, paused, 90000, "resume");
  expect(advance(phases, resumed, 91000)).toEqual({
    ...at(8777),
    since: 91000,
  });
});
it("не засчитывает пропуск или повтор дважды", () => {
  const skipped = change(phases, at(6000), 6000, "next");
  expect(skipped).toMatchObject({ step: 3, done: [] });
  expect(change(phases, skipped, 6000, "back").step).toBe(1);
  const repeat = change(phases, at(70000), 70000, "repeat");
  expect(advance(phases, repeat, 115000).done).toEqual([0, 1]);
  expect(change(phases, repeat, 70000, "finish").since).toBeNull();
});
it("подаёт сигнал только при переходе границы", () => {
  expect(cue(phases, at(1999), at(2000))).toBe("tick");
  expect(cue(phases, at(2000), at(2050))).toBeNull();
  expect(cue(phases, at(4999), at(5000))).toBe("start");
  expect(cue(phases, at(49000), at(50000))).toBe("rest");
  expect(cue(phases, at(50000), at(1115000))).toBe("end");
  const side = phases.findIndex((p) => p.side);
  expect(
    cue(
      phases,
      { ...initial, step: side, offset: 22400 },
      { ...initial, step: side, offset: 22500 },
    ),
  ).toBe("side");
});
