import { useEffect, useState } from "react";
import { assess, dose, type Prescription } from "../domain/coaching";
import type { Program } from "../domain/solo";
import { clock } from "../domain/timer";
import { guides } from "./ExerciseGuide";
import s from "./Quick.module.css";

export default function Assessment({
  goal,
  name,
  version,
  save,
  close,
  signal,
}: {
  goal: Prescription;
  name: string;
  version: number;
  save: (program: Program, seconds: number) => Promise<void>;
  close: () => void;
  signal: () => void;
}) {
  const [start, begin] = useState<number>();
  const [now, tick] = useState(0);
  const [result, stop] = useState<number>();
  const [saved, finish] = useState<Program>();
  const [busy, wait] = useState(false);
  const [error, warn] = useState(false);
  const { timed, side, mobility } = goal;
  const running = start !== undefined && result === undefined;
  const elapsed = start === undefined ? 0 : Math.floor((now - start) / 1000);
  useEffect(() => {
    if (!running || !timed || start === undefined) return;
    let announced = false;
    function refresh() {
      const time = Date.now();
      if (time >= start! && !announced) {
        announced = true;
        signal();
      }
      tick(time);
      if (time - start! >= 3600000) stop(3600);
    }
    const timer = setInterval(refresh, 100);
    return () => clearInterval(timer);
  }, [running, timed, start]);
  async function submit(maximum: number) {
    if (busy || start === undefined) return;
    const program = assess(goal, maximum, version);
    wait(true);
    try {
      await save(
        program,
        timed
          ? maximum
          : Math.max(
              1,
              Math.min(86400, Math.floor((Date.now() - start) / 1000)),
            ),
      );
      finish(program);
    } catch {
      warn(true);
    } finally {
      wait(false);
    }
  }
  if (saved)
    return (
      <>
        <h2>Пробный подход завершён</h2>
        <p>
          {name} · {saved.maximum} {timed ? "сек" : "повт."}
          {side ? " на сторону" : ""}
        </p>
        <h3>На следующее занятие</h3>
        <p>
          75% от результата на подход, округляем вниз до целого. Минимум — 1.
        </p>
        <strong>
          {saved.sets} × {dose({ ...goal, target: saved })}
        </strong>
        {saved.sets > 1 && <p>Отдых между подходами · {saved.rest} сек</p>}
        <p>
          На сегодня достаточно. Перед следующим занятием дай мышцам
          восстановиться.
        </p>
        <button className={s.primary} onClick={close}>
          Готово
        </button>
      </>
    );
  return (
    <>
      <h2>{name}</h2>
      <strong>Один пробный подход</strong>
      {start === undefined ? (
        <>
          <img
            src={import.meta.env.BASE_URL + "exercises/" + guides[name].photo}
            alt={name}
          />
          <p>{guides[name].tip}</p>
          <p>
            {mobility
              ? "Двигайся в комфортной амплитуде, без усилия через боль."
              : timed
                ? "Удерживай положение, пока сохраняешь технику и ровно дышишь."
                : "Посчитай, сколько повторений получится с хорошей техникой."}{" "}
            {side
              ? "Начни с более слабой стороны. Её результат задаст цель для обеих сторон."
              : ""}
          </p>
          <p>Сначала разомнись. Остановись при боли или потере техники.</p>
          <button
            className={s.primary}
            onClick={() => {
              const time = Date.now();
              tick(time);
              begin(time + (timed ? 5000 : 0));
            }}
          >
            {timed ? "Начать через 5 секунд" : "Начать подход"}
          </button>
        </>
      ) : timed ? (
        <>
          <p role="status">
            {result !== undefined
              ? "Результат"
              : elapsed < 0
                ? "Приготовься"
                : "Удерживай положение"}
          </p>
          <strong className={s.clock} role="timer">
            {clock(result ?? Math.abs(elapsed))}
          </strong>
          {result === undefined ? (
            <button
              disabled={elapsed < 0}
              className={s.primary}
              onClick={() =>
                stop(
                  Math.min(
                    3600,
                    Math.max(0, Math.floor((Date.now() - start) / 1000)),
                  ),
                )
              }
            >
              Стоп
            </button>
          ) : result > 0 ? (
            <button
              disabled={busy}
              className={s.primary}
              onClick={() => submit(result)}
            >
              Сохранить результат
            </button>
          ) : (
            <p>Прошло меньше секунды. Результат не сохранён.</p>
          )}
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(Number(new FormData(e.currentTarget).get("maximum")));
          }}
        >
          <p>Остановись, как только техника начнёт ухудшаться.</p>
          <label>
            Сколько чистых повторений получилось
            {side ? " на одной стороне" : ""}?
            <input
              className={s.maximum}
              type="number"
              inputMode="numeric"
              name="maximum"
              required
              min={1}
              max={1000}
            />
          </label>
          <button disabled={busy} className={s.primary}>
            Сохранить результат
          </button>
        </form>
      )}
      {error && (
        <p role="alert">Не удалось сохранить результат. Попробуй ещё раз.</p>
      )}
      <button disabled={busy} onClick={close}>
        Выйти без сохранения
      </button>
    </>
  );
}
