import { useCalendar } from "../data/calendar";
import Feedback from "./Feedback";
import { useFeedback } from "../data/feedback";
import type { Account } from "../data/cloud";
import type { Ratings } from "../domain/progress";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Volume2,
  VolumeX,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  X,
  CheckCircle2,
} from "lucide-react";
import {
  advance,
  change,
  clock,
  cue,
  remaining,
  sequence,
  start,
  type Action,
  type Timer,
} from "../domain/timer";
import { validPlan, type DailyWorkout } from "../domain/workout";
import { guides } from "./ExerciseGuide";
import { useSignals } from "./useSignals";
import s from "./Player.module.css";

type Session = {
  plan: DailyWorkout;
  timer: Timer;
  muted: boolean;
  custom?: boolean;
  rest?: number;
};
function restore(key: string): Session | null {
  try {
    const saved: Session = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (!validPlan(saved.plan, saved.plan.date, true)) return null;
    const { timer } = saved;
    const phase = sequence(
      saved.plan.blocks.flatMap((b) => b.exercises),
      saved.rest,
    )[timer.step];
    if (
      !phase ||
      !(timer.offset >= 0 && timer.offset < phase.seconds * 1000) ||
      !Array.isArray(timer.done)
    )
      return null;
    return { ...saved, timer: { ...timer, since: null } };
  } catch {
    return null;
  }
}

export default function Player({
  owner,
  account,
  children,
}: {
  owner: string;
  account: Account | null;
  children: (
    launch: (
      plan: DailyWorkout,
      rest?: number,
      sound?: boolean,
      custom?: boolean,
    ) => void,
    ratings: Ratings,
    message: string,
    calendar: ReturnType<typeof useCalendar>,
  ) => React.ReactNode;
}) {
  const calendar = useCalendar(account);
  const feedback = useFeedback(account);
  const key = "HomeFitness:active:" + owner;
  const [session, setSession] = useState(() => restore(key));
  const [exit, setExit] = useState(false);
  const resumeAfterCancel = useRef(false);
  const timer = session?.timer;
  const running = timer?.since != null;
  const { enable, signal } = useSignals(running);
  const plan = session?.plan;
  const list = useMemo(
    () => plan?.blocks.flatMap((b) => b.exercises) ?? [],
    [plan],
  );
  const phases = useMemo(
    () => sequence(list, session?.rest),
    [list, session?.rest],
  );
  const phase = timer && phases[timer.step];
  const muted = session?.muted;
  const previous = useRef<Timer | null>(null);
  useEffect(() => {
    if (!running) return;
    const tick = () =>
      setSession((current) =>
        current
          ? { ...current, timer: advance(phases, current.timer, Date.now()) }
          : null,
      );
    const id = setInterval(tick, 150);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [running, phases]);
  useEffect(() => {
    if (timer && previous.current && !muted && (running || !phase))
      signal(cue(phases, previous.current, timer));
    previous.current = timer ?? null;
  }, [timer, muted, phases]);
  useEffect(() => {
    try {
      if (session && phase)
        sessionStorage.setItem(key, JSON.stringify(session));
      else sessionStorage.removeItem(key);
    } catch {
      /* Playback works with browser storage disabled. */
    }
  }, [session, phase, key]);
  const saveResult = calendar.save;
  useEffect(() => {
    if (plan && timer && !phase && timer.done.length > 0) {
      void saveResult(
        plan.date,
        {
          done: timer.done.length,
          total: list.length,
          seconds: Math.min(86400, Math.floor(timer.elapsed / 1000)),
        },
        timer.done.map((i) => list[i].name),
      );
    }
  }, [plan, timer, phase, list, saveResult]);
  if (!feedback.ratings && !session) return <p>Загрузка тренировки…</p>;
  if (!session || !timer)
    return children(
      (plan, rest = 15, sound = true, custom = false) => {
        if (sound) enable();
        setSession({
          plan,
          timer: start(Date.now()),
          muted: !sound,
          rest,
          custom,
        });
        window.scrollTo(0, 0);
      },
      feedback.ratings!,
      feedback.message,
      calendar,
    );
  const act = (action: Action) => {
    if (action === "resume" && !muted) enable();
    setSession((current) =>
      current
        ? {
            ...current,
            timer: change(phases, current.timer, Date.now(), action),
          }
        : null,
    );
  };
  if (!phase)
    return (
      <main className={s.player}>
        <CheckCircle2 size={54} />
        <h1>
          {timer.done.length === list.length
            ? "Тренировка завершена!"
            : "Занятие окончено"}
        </h1>
        <p>
          Выполнено упражнений {timer.done.length} из {list.length}
        </p>
        <p>Время занятия {clock(Math.floor(timer.elapsed / 1000))}</p>
        {!session.custom &&
        session.plan.blocks.length === 3 &&
        timer.done.length > 0 &&
        feedback.ratings ? (
          <Feedback
            day={session.plan.date}
            ratings={feedback.ratings}
            done={timer.done.length}
            total={list.length}
            save={feedback.save}
            close={() => setSession(null)}
          />
        ) : (
          <button className={s.primary} onClick={() => setSession(null)}>
            Вернуться к плану
          </button>
        )}
      </main>
    );
  const ex = list[phase.index];
  const work = phase.kind === "work";
  const guide = guides[ex.name];
  const left = phase.seconds - timer.offset / 1000;
  const side = phase.side && timer.offset >= phase.seconds * 500;
  return (
    <main className={s.player}>
      <header>
        <button
          aria-label={muted ? "Включить звук" : "Выключить звук"}
          onClick={() => {
            if (muted) enable();
            setSession((current) =>
              current ? { ...current, muted: !current.muted } : null,
            );
          }}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
        <strong>
          {ex.stage} · {phase.index + 1} из {list.length}
        </strong>
        <button
          aria-label="Завершить тренировку"
          disabled={exit}
          onClick={() => {
            resumeAfterCancel.current = running;
            act("pause");
            setExit(true);
          }}
        >
          <X />
        </button>
      </header>
      <progress
        max={remaining(phases, start(0))}
        value={remaining(phases, start(0)) - remaining(phases, timer)}
      />
      {exit ? (
        <section>
          <h2>Закончить тренировку?</h2>
          <button
            className={s.primary}
            onClick={() => {
              setExit(false);
              act("finish");
            }}
          >
            Завершить
          </button>
          <button
            onClick={() => {
              setExit(false);
              if (resumeAfterCancel.current) act("resume");
            }}
          >
            Отмена
          </button>
        </section>
      ) : (
        <>
          <div className={s.label} role="status">
            {!running
              ? "Пауза"
              : phase.manual
                ? "В своём темпе"
                : phase.kind === "ready"
                  ? "Приготовьтесь"
                  : !work
                    ? "Отдых · далее"
                    : phase.side
                      ? side
                        ? timer.offset < phase.seconds * 500 + 3000
                          ? "Смените сторону"
                          : "Вторая сторона"
                        : "Первая сторона"
                      : "Выполняйте"}
          </div>
          <h1>{ex.name}</h1>
          <img
            src={import.meta.env.BASE_URL + "exercises/" + guide.photo}
            alt={ex.name}
          />
          {phase.manual ? (
            <>
              <h2>
                {ex.reps} повт.{phase.side ? " на каждую сторону" : ""}
              </h2>
              <button
                disabled={!running}
                className={s.primary}
                onClick={() => act("complete")}
              >
                Подход выполнен
              </button>
            </>
          ) : (
            <>
              <div role="timer" className={s.time}>
                {clock(left)}
              </div>
              <div>Осталось примерно {clock(remaining(phases, timer))}</div>
            </>
          )}
          <nav>
            <button
              aria-label="Предыдущее упражнение"
              disabled={!phase.index}
              onClick={() => act("back")}
            >
              <SkipBack />
            </button>
            <button
              className={s.primary}
              onClick={() => act(running ? "pause" : "resume")}
            >
              {running ? <Pause /> : <Play />}
              {running ? "Пауза" : "Продолжить"}
            </button>
            <button
              aria-label={
                work ? "Пропустить упражнение" : "Пропустить ожидание"
              }
              onClick={() => act("next")}
            >
              <SkipForward />
            </button>
          </nav>
          <p>
            {guide.tip} {ex.hint}
          </p>
          <strong>
            {!work
              ? ex.reps
                ? "Затем " +
                  ex.reps +
                  " повт." +
                  (phases[timer.step + 1]?.side ? " на сторону" : "")
                : "Затем " + clock(ex.seconds) + " работы"
              : list[phase.index + 1]
                ? "Далее · " + list[phase.index + 1].name
                : "Последнее упражнение"}
          </strong>
          <button onClick={() => act("repeat")}>
            <RotateCcw size={17} /> С начала упражнения
          </button>
        </>
      )}
    </main>
  );
}
