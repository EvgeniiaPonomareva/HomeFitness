import Builder from "./Builder";
import { useEffect, useRef, useState } from "react";
import { X, ListFilter, Play } from "lucide-react";
import { usePrograms } from "../data/programs";
import type { Account } from "../data/cloud";
import type { useCalendar } from "../data/calendar";
import { catalog, type DailyWorkout } from "../domain/workout";
import { equipmentLabel } from "../domain/personal";
import type { Profile } from "../domain/profile";
import { initial, nextTarget, achieved, type Target } from "../domain/solo";
import { clock } from "../domain/timer";
import { guides } from "./ExerciseGuide";
import { useSignals } from "./useSignals";
import s from "./Quick.module.css";

type Props = {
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
  const [open, set] = useState<"blocks" | "solo" | null>(null);
  const id = props.profile?.soloId;
  const selected = id == null ? undefined : catalog[id];
  const goal = (id != null && progress.programs?.[id]) || initial;
  const [active, lock] = useState(false);
  return (
    <div className={s.quick}>
      {selected && (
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
          {progress.programs && (
            <p>
              {goal.sets} × {goal.reps} · отдых {goal.rest} сек
            </p>
          )}
          {progress.message && <p>{progress.message}</p>}
          <button
            className={s.primary}
            disabled={!progress.programs}
            onClick={() => {
              set("solo");
              dialog.current?.showModal();
            }}
          >
            <Play size={18} />К подходам
          </button>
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
      <dialog
        aria-label={
          open === "solo" ? selected?.name : "Собрать свою тренировку"
        }
        ref={dialog}
        onCancel={(e) => {
          if (active) e.preventDefault();
        }}
        onClose={() => {
          set(null);
          lock(false);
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
        {open === "solo" && selected && (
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
  close,
  lock,
}: Props & {
  progress: ReturnType<typeof usePrograms>;
  close: () => void;
  lock: (active: boolean) => void;
}) {
  const { programs, save, message } = progress;
  const id = profile!.soloId!;
  const name = catalog[id].name;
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
        <h2>{name}</h2>
        <button aria-label="Закрыть" onClick={close}>
          <X />
        </button>
      </div>
      {message && <p>{message}</p>}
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
  );
}
