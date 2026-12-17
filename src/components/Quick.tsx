import { useEffect, useRef, useState } from "react";
import { X, ListFilter, Play } from "lucide-react";
import { usePrograms } from "../data/programs";
import type { Account } from "../data/cloud";
import type { useCalendar } from "../data/calendar";
import { catalog, type DailyWorkout } from "../domain/workout";
import { allowed, equipmentLabel } from "../domain/personal";
import type { Profile } from "../domain/profile";
import { initial, nextTarget, achieved, type Target } from "../domain/solo";
import { clock, remaining, sequence, start } from "../domain/timer";
import { guides } from "./ExerciseGuide";
import { useSignals } from "./useSignals";
import s from "./Quick.module.css";

type Props = {
  plan: DailyWorkout;
  profile?: Profile;
  account: Account | null;
  calendar: ReturnType<typeof useCalendar>;
  launch: (plan: DailyWorkout, rest?: number, sound?: boolean) => void;
};

export default function Quick(props: Props) {
  const progress = usePrograms(props.account);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, set] = useState(false);
  const [active, lock] = useState(false);
  return (
    <div className={s.quick}>
      <button
        className={s.choose}
        onClick={() => {
          set(true);
          dialog.current?.showModal();
        }}
      >
        <ListFilter size={19} />
        Выбрать блок или упражнение
      </button>
      <dialog
        aria-label="Короткая тренировка"
        ref={dialog}
        onCancel={(e) => {
          if (active) e.preventDefault();
        }}
        onClose={() => {
          set(false);
          lock(false);
        }}
      >
        {open && (
          <Picker
            {...props}
            progress={progress}
            lock={lock}
            close={() => dialog.current?.close()}
          />
        )}
      </dialog>
    </div>
  );
}
function Picker({
  plan,
  profile,
  progress,
  calendar,
  launch,
  close,
  lock,
}: Props & {
  progress: ReturnType<typeof usePrograms>;
  close: () => void;
  lock: (active: boolean) => void;
}) {
  const { programs, save, message } = progress;
  const [solo, mode] = useState(false);
  const [index, select] = useState(2);
  const block = plan.blocks[index];
  const choices = catalog.filter((ex) => !profile || allowed(ex.name, profile));
  const [name, choose] = useState(
    () =>
      choices.find((x) => x.name === "Отжимания от стены")?.name ??
      choices[0]?.name,
  );
  const id = catalog.findIndex((x) => x.name === name);
  const saved = programs?.[id];
  const guide = guides[name];
  const [target, set] = useState<Target>();
  const [actual, record] = useState<number[]>([]);
  const [end, rest] = useState(0);
  const [now, tick] = useState(0);
  const [finished, finish] = useState(false);
  const [busy, wait] = useState(false);
  const [error, warn] = useState(false);
  const began = useRef(0);
  const { enable, signal } = useSignals(!!target && !finished);
  const sound = profile?.sound !== false;
  useEffect(() => {
    if (!end) return;
    const timer = setInterval(() => {
      const time = Date.now();
      if (time >= end) {
        rest(0);
        if (sound) signal("start");
      }
      tick(time);
    }, 150);
    return () => clearInterval(timer);
  }, [end, sound]);
  function complete(result: number[]) {
    rest(0);
    finish(true);
    if (sound) signal("end");
    void calendar.save(plan.date, {
      done: result.length,
      total: target!.sets,
      seconds: Math.max(
        0,
        Math.min(86400, Math.floor((Date.now() - began.current) / 1000)),
      ),
    });
  }
  if (target && finished)
    return (
      <>
        <h2>{name}</h2>
        <p>
          Выполнено подходов {actual.length} из {target.sets}
        </p>
        <strong>Повторения · {actual.join(" / ")}</strong>
        <h3>Как далось упражнение?</h3>
        {[1, 0, -1].map((r) => {
          const next = nextTarget(target, actual, r);
          if (r === 1 && (!achieved(target, actual) || next === target))
            return null;
          return (
            <button
              key={r}
              className={r === 0 ? s.primary : s.choice}
              disabled={busy}
              onClick={async () => {
                wait(true);
                try {
                  await save(id, {
                    ...next,
                    actual,
                    version: (saved?.version ?? 0) + 1,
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
                  ? "Повторить нагрузку"
                  : "Упростить"}{" "}
              · {next.sets} × {next.reps}
            </button>
          );
        })}
        <p>
          Выбор сохранит результат и цель на следующий раз только для этого
          упражнения.
        </p>
        {error && (
          <p role="alert">Не удалось сохранить подходы. Попробуйте ещё раз.</p>
        )}
        <button disabled={busy} onClick={close}>
          Выйти без сохранения подходов
        </button>
      </>
    );
  const photo = guide && (
    <img
      src={import.meta.env.BASE_URL + "exercises/" + guide.photo}
      alt={name}
    />
  );
  if (target)
    return (
      <>
        <h2>{name}</h2>
        <strong>
          Подход {actual.length + 1} из {target.sets} · цель {target.reps}
        </strong>
        {photo}
        {end ? (
          <>
            <p>Отдых</p>
            <strong className={s.clock} role="timer">
              {clock((end - now) / 1000)}
            </strong>
            <button className={s.primary} onClick={() => rest(0)}>
              Пропустить отдых
            </button>
          </>
        ) : (
          <form
            key={actual.length}
            onSubmit={(e) => {
              e.preventDefault();
              const result = [
                ...actual,
                Number(new FormData(e.currentTarget).get("done")),
              ];
              record(result);
              if (result.length === target.sets) complete(result);
              else if (target.rest) {
                const time = Date.now();
                tick(time);
                rest(time + target.rest * 1000);
                if (sound) signal("rest");
              }
            }}
          >
            <p>{guide.tip}</p>
            <label>
              Сколько повторений выполнено?
              <input
                required
                name="done"
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                defaultValue={target.reps}
              />
            </label>
            <button className={s.primary}>Подход выполнен</button>
          </form>
        )}
        {actual.length > 0 && <p>Выполнено · {actual.join(" / ")}</p>}
        <button onClick={() => (actual.length ? complete(actual) : close())}>
          Завершить досрочно
        </button>
      </>
    );
  return (
    <>
      <div className={s.title}>
        <h2>Что выберем?</h2>
        <button aria-label="Закрыть" onClick={close}>
          <X />
        </button>
      </div>
      <div className={s.tabs}>
        {["Блок", "Упражнение"].map((label, i) => (
          <button
            key={label}
            aria-pressed={solo === !!i}
            onClick={() => mode(!!i)}
          >
            {label}
          </button>
        ))}
      </div>
      {!solo ? (
        <>
          {plan.blocks.map((b, i) => (
            <button
              key={b.stage}
              className={s.choice}
              aria-pressed={index === i}
              onClick={() => select(i)}
            >
              {b.stage}
              <span>
                {clock(
                  remaining(sequence(b.exercises, profile?.rest), start(0)),
                )}
              </span>
            </button>
          ))}
          <p>{[...new Set(block.exercises.map((x) => x.name))].join(" · ")}</p>
          <button
            className={s.primary}
            onClick={() => {
              close();
              launch(
                { ...plan, blocks: [block] },
                profile?.rest,
                profile?.sound,
              );
            }}
          >
            <Play size={18} />
            Начать блок
          </button>
        </>
      ) : (
        <>
          {message && <p>{message}</p>}
          <select
            aria-label="Упражнение"
            value={name}
            onChange={(e) => choose(e.target.value)}
          >
            {choices.map((x) => (
              <option key={x.name}>{x.name}</option>
            ))}
          </select>
          {photo}
          <p>{equipmentLabel(name, profile)}</p>
          {saved && <p>В прошлый раз · {saved.actual.join(" / ")}</p>}
          {programs && guide && (
            <form
              key={name + saved?.version}
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const reps = Number(data.get("reps"));
                set({
                  sets: Number(data.get("sets")),
                  rest: Number(data.get("rest")),
                  reps,
                  base: saved?.reps === reps ? saved.base : reps,
                });
                began.current = Date.now();
                lock(true);
                if (sound) enable();
                e.currentTarget.closest("dialog")?.scrollTo(0, 0);
              }}
            >
              <div className={s.fields}>
                {(["sets", "reps", "rest"] as const).map((field, i) => (
                  <label key={field}>
                    {["Подходы", "Повторы", "Отдых, с"][i]}
                    <input
                      name={field}
                      required
                      type="number"
                      inputMode="numeric"
                      min={i === 2 ? 0 : 1}
                      max={[10, 100, 300][i]}
                      defaultValue={saved?.[field] ?? initial[field]}
                    />
                  </label>
                ))}
              </div>
              <button className={s.primary}>
                <Play size={18} />
                Начать упражнение
              </button>
            </form>
          )}
        </>
      )}
    </>
  );
}
