import { alternates, perSide, shownReps } from "../domain/moves";
import { useState } from "react";
import { ChevronRight, Plus, X, ArrowLeft } from "lucide-react";
import type { DailyWorkout, Exercise } from "../domain/workout";
import { searchExercises } from "../domain/sections";
import { repetitions } from "../domain/progress";
import Order from "./Order";
import type { Draft } from "../domain/edit";
import { allowed } from "../domain/personal";
import type { Profile } from "../domain/profile";
import { clock, sequence, remaining, start } from "../domain/timer";
import { workTime, distribute } from "../domain/builder";
import { guides } from "./ExerciseGuide";
import s from "./Builder.module.css";

export function Library({
  stage = "",
  profile,
  pick,
}: {
  stage?: string;
  profile?: Profile;
  pick: (ex: Exercise) => void;
}) {
  const [query, search] = useState("");
  const items = searchExercises(query, stage, "", "").filter(
    (ex) =>
      (stage ||
        (ex.stage !== "Зарядка" &&
          !["Мягкие повороты головы", "Спокойное дыхание стоя"].includes(
            ex.name,
          ))) &&
      (!profile || allowed(ex.name, profile)),
  );
  return (
    <div className={s.library}>
      <input
        type="search"
        aria-label="Поиск упражнений"
        placeholder="Поиск по названию"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div key={query} className={s.results}>
        {items.map((ex) => (
          <button key={ex.name} onClick={() => pick(ex)}>
            <img
              alt=""
              loading="lazy"
              src={
                import.meta.env.BASE_URL + "exercises/" + guides[ex.name].photo
              }
            />
            {ex.name}
            {stage && <Plus size={18} />}
          </button>
        ))}
        {!items.length && <p>Ничего не найдено</p>}
      </div>
    </div>
  );
}

export default function Builder({
  draftState,
  saveDraft,
  plan,
  profile,
  run,
}: {
  draftState: Draft;
  saveDraft: (d: Draft) => void;
  plan: DailyWorkout;
  profile?: Profile;
  run: (plan: DailyWorkout) => void;
}) {
  const { blocks: draft, selected } = draftState;
  const [undo, remember] = useState<Draft>();
  const [editing, edit] = useState<number | null>(null);
  const blocks = draft.filter((_, i) => selected[i]);
  const total = remaining(
    sequence(
      blocks.flatMap((b) => b.exercises),
      profile?.rest,
    ),
    start(0),
  );
  function toggle(i: number, on: boolean) {
    saveDraft({
      blocks: draft,
      selected: draft.map((_, j) => (i === j ? on : !!selected[j])),
    });
    remember(undefined);
  }
  if (editing !== null) {
    const { stage, exercises: list } = draft[editing];
    const update = (exercises: Exercise[], removing = false) => {
      remember(removing ? draftState : undefined);
      saveDraft({
        selected,
        blocks: draft.map((b, i) => (i === editing ? { stage, exercises } : b)),
      });
    };
    const time = workTime(list);
    const valid =
      list.length > 0 &&
      list.every(
        (ex) =>
          (ex.reps === undefined ||
            (Number.isInteger(ex.reps) && ex.reps > 0 && ex.reps <= 100)) &&
          Number.isInteger(ex.seconds) &&
          ex.seconds > 0 &&
          ex.seconds <= 120,
      );
    return (
      <div className={s.editor}>
        <button onClick={() => edit(null)}>
          <ArrowLeft size={18} />К блокам
        </button>
        <h3>
          {stage} · {clock(time)}
        </h3>
        {undo && (
          <button
            onClick={() => {
              saveDraft(undo);
              remember(undefined);
            }}
          >
            Отменить удаление
          </button>
        )}
        {list.length > 0 && (
          <>
            {stage === "Заминка" && (
              <>
                <p>
                  Время работы без отдыха. Распределить поровну между
                  упражнениями
                </p>
                <form
                  key={time}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const data = new FormData(e.currentTarget);
                    const next = distribute(
                      list,
                      Number(data.get("minutes")) * 60 +
                        Number(data.get("seconds")),
                    );
                    if (next) update(next);
                    else
                      window.alert(
                        "Для этого количества упражнений выберите от " +
                          clock(list.length) +
                          " до " +
                          clock(120 * list.length),
                      );
                  }}
                >
                  <label>
                    Мин
                    <input
                      required
                      name="minutes"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      defaultValue={Math.floor(time / 60)}
                    />
                  </label>
                  <label>
                    Сек
                    <input
                      required
                      name="seconds"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={59}
                      defaultValue={time % 60}
                    />
                  </label>
                  <button>Применить</button>
                </form>
              </>
            )}
            <div className={s.sub}>
              {stage === "Разминка"
                ? "Без пауз · по 30 секунд"
                : "Порядок выполнения"}
            </div>
            <div data-order>
              {list.map((ex, i) => (
                <div data-row key={i}>
                  <div className={s.row}>
                    <span>
                      {ex.name} ·{" "}
                      {ex.reps !== undefined
                        ? perSide(ex.name)
                          ? "повт. на каждую сторону"
                          : "повт."
                        : "сек"}
                    </span>
                    <input
                      type="number"
                      min={1}
                      disabled={stage === "Разминка"}
                      max={
                        ex.reps !== undefined
                          ? alternates(ex.name)
                            ? 50
                            : 100
                          : 120
                      }
                      inputMode="numeric"
                      aria-label={
                        ex.name +
                        (ex.reps !== undefined
                          ? perSide(ex.name)
                            ? ", повторений на каждую сторону"
                            : ", повторений"
                          : ", секунд")
                      }
                      value={
                        (ex.reps === undefined
                          ? ex.seconds
                          : shownReps(ex.name, ex.reps)) || ""
                      }
                      onChange={(e) =>
                        update(
                          list.map((x, j) =>
                            i === j
                              ? x.reps !== undefined
                                ? {
                                    ...x,
                                    reps:
                                      Number(e.target.value) *
                                      (alternates(x.name) ? 2 : 1),
                                    seconds: Math.min(
                                      120,
                                      Number(e.target.value) *
                                        (perSide(x.name) ? 10 : 5),
                                    ),
                                  }
                                : { ...x, seconds: Number(e.target.value) }
                              : x,
                          ),
                        )
                      }
                    />
                  </div>
                  <Order
                    list={list}
                    index={i}
                    update={update}
                    remove={() =>
                      update(
                        list.filter((_, j) => j !== i),
                        true,
                      )
                    }
                  />
                </div>
              ))}
            </div>
            <button onClick={() => update([], true)}>Очистить список</button>
          </>
        )}
        <h3>Добавить упражнение</h3>
        {list.length < 100 ? (
          <Library
            profile={profile}
            stage={stage}
            pick={(ex) =>
              update([
                ...list,
                {
                  ...ex,
                  seconds: stage === "Разминка" ? 30 : ex.seconds,
                  reps: repetitions(ex, 0),
                },
              ])
            }
          />
        ) : (
          <p>В блоке уже 100 упражнений</p>
        )}
        <button
          className={s.action}
          disabled={!valid}
          onClick={() => edit(null)}
        >
          Готово · {list.length} · {clock(time)}
        </button>
      </div>
    );
  }
  return (
    <div className={s.builder}>
      <p>Отметьте блоки и настройте каждый по желанию</p>
      {draft.map(({ stage, exercises }, i) => (
        <div key={stage} className={s.card} data-on={!!selected[i]}>
          <label>
            <input
              type="checkbox"
              checked={!!selected[i]}
              onChange={(e) => toggle(i, e.target.checked)}
            />
            <span>
              {stage}
              <small>
                {exercises.length} упр. · {clock(workTime(exercises))} работы
              </small>
            </span>
          </label>
          <button
            aria-label={"Настроить " + stage}
            onClick={() => {
              toggle(i, true);
              edit(i);
            }}
          >
            <ChevronRight />
          </button>
        </div>
      ))}
      <p>С отдыхом и переходами ≈ {clock(total)}</p>
      <button
        className={s.action}
        disabled={
          !blocks.length ||
          blocks.some(
            (b) =>
              !b.exercises.length ||
              b.exercises.some(
                (e) =>
                  (e.reps !== undefined &&
                    (!Number.isInteger(e.reps) ||
                      e.reps < 1 ||
                      e.reps > 100)) ||
                  !Number.isInteger(e.seconds) ||
                  e.seconds < 1 ||
                  e.seconds > 120,
              ),
          )
        }
        onClick={() => run({ ...plan, blocks })}
      >
        Начать тренировку
      </button>
    </div>
  );
}
