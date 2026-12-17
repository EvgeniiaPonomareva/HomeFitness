import Assessment from "./Assessment";
import Builder from "./Builder";
import { useEffect, useRef, useState } from "react";
import { X, ListFilter, Play } from "lucide-react";
import { usePrograms } from "../data/programs";
import type { Account } from "../data/cloud";
import type { useCalendar } from "../data/calendar";
import { catalog, type DailyWorkout } from "../domain/workout";
import { equipmentLabel } from "../domain/personal";
import type { Draft } from "../domain/edit";
import { initial, type Profile } from "../domain/profile";
import {
  adjust,
  dose,
  prescription,
  type Prescription,
} from "../domain/coaching";
import { clock } from "../domain/timer";
import { guides } from "./ExerciseGuide";
import { useSignals } from "./useSignals";
import s from "./Quick.module.css";

type Props = {
  draft: Draft;
  saveDraft: (draft: Draft) => void;
  library?: (run: ((id: number) => void) | undefined) => React.ReactNode;
  showBuilder?: boolean;
  plan: DailyWorkout;
  restDay?: boolean;
  profile?: Profile;
  account: Account | null;
  calendar: ReturnType<typeof useCalendar>;
  launch: (
    plan: DailyWorkout,
    rest?: number,
    sound?: boolean,
    custom?: boolean,
  ) => void;
};

export default function Quick(props: Props) {
  const progress = usePrograms(props.account);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, set] = useState<"blocks" | "solo" | "test" | null>(null);
  const [picked, pick] = useState<number>();
  const id = props.library ? picked : props.profile?.soloId;
  useEffect(() => {
    if (props.showBuilder) {
      set("blocks");
      dialog.current?.showModal();
      history.replaceState(null, "", "#today");
    }
  }, [props.showBuilder]);
  const selected = id == null ? undefined : catalog[id];
  const goal =
    selected && props.profile && id != null
      ? prescription(selected, props.profile, progress.programs?.[id])
      : undefined;
  const [attempt, start] = useState<{
    goal: Prescription;
    version: number;
    began: number;
  }>();
  const { enable, signal } = useSignals(!!attempt);

  function launchSolo(test: boolean, exerciseId = id) {
    if (exerciseId == null) return;
    pick(exerciseId);
    const goal = prescription(
      catalog[exerciseId],
      props.profile ?? initial,
      progress.programs?.[exerciseId],
    );
    if (props.profile?.sound !== false) enable();
    start({
      goal,
      version: progress.programs?.[exerciseId]?.version ?? 0,
      began: Date.now(),
    });
    set(test ? "test" : "solo");
    dialog.current?.showModal();
  }
  return (
    <>
      {props.library?.(
        progress.programs
          ? (id) => launchSolo(!progress.programs?.[id]?.maximum, id)
          : undefined,
      )}
      <div className={s.quick}>
        {props.library && progress.message && (
          <p role="status">{progress.message}</p>
        )}
        {!props.library && (
          <>
            {selected && goal && (
              <section className={s.solo}>
                <small>
                  {props.restDay
                    ? "День отдыха · можно начать сегодня"
                    : "Моё упражнение"}
                </small>
                <h1>{selected.name}</h1>
                <img
                  src={
                    import.meta.env.BASE_URL +
                    "exercises/" +
                    guides[selected.name].photo
                  }
                  alt={selected.name}
                />
                {progress.programs &&
                  (goal.maximum ? (
                    <>
                      <strong>
                        {goal.target.sets} × {dose(goal)}
                      </strong>
                      {goal.target.sets > 1 && (
                        <p>Отдых между подходами · {goal.target.rest} сек</p>
                      )}
                      <p>
                        Пробный результат · {goal.maximum}{" "}
                        {goal.timed ? "сек" : "повт."}
                        {goal.side ? " на сторону" : ""}
                      </p>
                    </>
                  ) : (
                    <>
                      <strong>Сначала один пробный подход</strong>
                      <p>
                        {goal.timed
                          ? "Секундомер измерит время."
                          : "Введи число повторений после подхода."}{" "}
                        По результату подберём нагрузку.
                      </p>
                    </>
                  ))}
                <p>{equipmentLabel(selected.name, props.profile)}</p>
                {progress.message && <p>{progress.message}</p>}
                <button
                  className={s.primary}
                  disabled={!progress.programs}
                  onClick={() => launchSolo(!goal.maximum)}
                >
                  <Play size={18} />
                  {goal.maximum ? "Начать упражнение" : "Пробный подход"}
                </button>
                {goal.maximum && (
                  <button onClick={() => launchSolo(true)}>
                    Повторить пробный подход
                  </button>
                )}
                <a href="#profile">Изменить в профиле</a>
              </section>
            )}
            <button
              className={s.choose}
              onClick={() => {
                set("blocks");
                dialog.current?.showModal();
              }}
            >
              <ListFilter size={19} />
              Собрать свою тренировку
            </button>
          </>
        )}
        <dialog
          aria-label={
            open !== "blocks" ? selected?.name : "Собрать свою тренировку"
          }
          ref={dialog}
          onCancel={(e) => {
            if (attempt) e.preventDefault();
          }}
          onClose={() => {
            set(null);
            start(undefined);
          }}
        >
          {open === "blocks" && (
            <>
              <div className={s.title}>
                <h2>Собрать тренировку</h2>
                <button
                  aria-label="Закрыть"
                  onClick={() => dialog.current?.close()}
                >
                  <X />
                </button>
              </div>
              <Builder
                draftState={props.draft}
                saveDraft={props.saveDraft}
                plan={props.plan}
                profile={props.profile}
                run={(custom) => {
                  dialog.current?.close();
                  props.launch(
                    custom,
                    props.profile?.rest,
                    props.profile?.sound,
                    true,
                  );
                }}
              />
            </>
          )}
          {open === "test" && selected && attempt && id != null && (
            <Assessment
              goal={attempt.goal}
              name={selected.name}
              version={attempt.version}
              signal={() => {
                if (props.profile?.sound !== false) signal("start");
              }}
              close={() => dialog.current?.close()}
              save={async (program, seconds) => {
                await progress.save(id, program);
                await props.calendar.save(
                  props.plan.date,
                  {
                    done: 1,
                    total: 1,
                    seconds,
                  },
                  [selected.name],
                );
              }}
            />
          )}
          {open === "solo" && selected && id != null && attempt && (
            <SoloSession
              id={id}
              {...props}
              progress={progress}
              attempt={attempt}
              signal={signal}
              close={() => dialog.current?.close()}
            />
          )}
        </dialog>
      </div>
    </>
  );
}
function SoloSession({
  id,
  plan,
  profile,
  progress,
  calendar,
  close,
  attempt,
  signal,
}: Props & {
  id: number;
  attempt: { goal: Prescription; version: number; began: number };
  signal: ReturnType<typeof useSignals>["signal"];
  progress: ReturnType<typeof usePrograms>;
  close: () => void;
}) {
  const name = catalog[id].name;
  const guide = guides[name];
  const [goal, change] = useState(attempt.goal);
  const { target, timed, side } = goal;
  const [actual, record] = useState<number[]>([]);
  const [phase, setPhase] = useState<"work" | "rest" | "finished" | "retry">(
    "work",
  );
  const [busy, wait] = useState(false);
  const [error, warn] = useState(false);
  const [since, begin] = useState(attempt.began);
  const [now, tick] = useState(attempt.began);
  const sound = profile?.sound !== false;
  const resting = phase === "rest";
  const seconds = resting
    ? target.rest
    : timed
      ? target.reps * (side ? 2 : 1)
      : 0;
  const left = Math.max(0, seconds - (now - since) / 1000);
  const second = timed && side && !resting && left <= target.reps;
  const played = useRef("");
  function transition(next: typeof phase) {
    const time = Date.now();
    tick(time);
    begin(time);
    setPhase(next);
    played.current = "";
  }
  useEffect(() => {
    if (!seconds || (phase !== "work" && !resting)) return;
    function refresh() {
      const time = Date.now();
      const elapsed = (time - since) / 1000;
      tick(time);
      if (elapsed >= seconds) {
        if (played.current === "end") return;
        played.current = "end";
        if (sound) signal(resting ? "start" : "end");
        if (resting) transition("work");
      } else if (
        !resting &&
        side &&
        elapsed >= seconds / 2 &&
        played.current !== "side"
      ) {
        played.current = "side";
        if (sound) signal("side");
      }
    }
    if (!resting && left === 0) return;
    const timer = setInterval(refresh, 150);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [phase, since, seconds, sound, side, left === 0]);
  function finish(result: number[]) {
    if (!result.length) {
      transition("retry");
      return;
    }
    transition("finished");
    if (sound && !timed) signal("end");
    void calendar.save(
      plan.date,
      {
        done: result.length,
        total: target.sets,
        seconds: Math.max(
          0,
          Math.min(86400, Math.floor((Date.now() - attempt.began) / 1000)),
        ),
      },
      [name],
    );
  }
  function confirmSet() {
    const result = [...actual, target.reps];
    record(result);
    if (result.length === target.sets) finish(result);
    else {
      transition("rest");
      if (sound) signal("rest");
    }
  }
  if (phase === "retry") {
    const easier = adjust(goal, [], -1);
    return (
      <>
        <h2>Остановились на первом подходе</h2>
        <p>Отдохни. Если появилась боль, заверши занятие.</p>
        {easier.reps < target.reps && (
          <button
            className={s.primary}
            onClick={() => {
              change({ ...goal, target: easier });
              transition("rest");
            }}
          >
            После отдыха · {dose({ ...goal, target: easier })}
          </button>
        )}
        <button onClick={close}>Завершить занятие</button>
      </>
    );
  }
  if (phase === "finished")
    return (
      <>
        <h2>{name}</h2>
        <p>
          Выполнено подходов {actual.length} из {target.sets}
        </p>
        <strong>
          {actual.length} × {dose(goal)}
        </strong>
        <h3>Как далось упражнение?</h3>
        {([1, 0, -1] as const).map((r) => (
          <button
            key={r}
            className={r === 0 ? s.primary : s.choice}
            disabled={busy}
            onClick={async () => {
              wait(true);
              try {
                await progress.save(id, {
                  ...adjust(goal, actual, r),
                  maximum: goal.maximum,
                  actual,
                  version: attempt.version + 1,
                });
                close();
              } catch {
                warn(true);
                wait(false);
              }
            }}
          >
            {r === 1
              ? "Слишком легко"
              : r === 0
                ? "В самый раз"
                : "Слишком тяжело"}
          </button>
        ))}
        <p>
          {actual.length < target.sets
            ? "После неполного занятия нагрузка не повысится."
            : "По оценке подберём нагрузку на следующее занятие."}
        </p>
        {error && (
          <p role="alert">Не удалось сохранить оценку. Попробуй ещё раз.</p>
        )}
        <button disabled={busy} onClick={close}>
          Пропустить оценку
        </button>
      </>
    );
  return (
    <>
      <h2>{name}</h2>
      <strong>
        Подход {actual.length + 1} из {target.sets} · {dose(goal)}
      </strong>
      <img
        src={import.meta.env.BASE_URL + "exercises/" + guide.photo}
        alt={name}
      />
      {resting ? (
        <>
          <p>Отдых</p>
          <strong className={s.clock} role="timer">
            {clock(left)}
          </strong>
        </>
      ) : (
        <>
          {timed && (
            <>
              <strong className={s.clock} role="timer">
                {clock(left)}
              </strong>
              <p role="status">
                {left === 0
                  ? "Время вышло"
                  : side
                    ? second
                      ? "Смени сторону"
                      : "Первая сторона"
                    : "Выполняй в удобном темпе"}
              </p>
            </>
          )}
          <p>{guide.tip}</p>
          <p>Сохраняй технику. Не работай до отказа.</p>
          <button
            className={s.primary}
            disabled={timed && left > 0}
            onClick={confirmSet}
          >
            Подход выполнен
          </button>
        </>
      )}
      <button onClick={() => finish(actual)}>Завершить досрочно</button>
    </>
  );
}
