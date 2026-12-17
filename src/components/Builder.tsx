import { useState } from "react";
import { ChevronRight, Plus, X, ArrowLeft } from "lucide-react";
import type { DailyWorkout, Exercise } from "../domain/workout";
import { searchExercises } from "../domain/sections";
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
    (ex) => !profile || allowed(ex.name, profile),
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
  plan,
  profile,
  run,
}: {
  plan: DailyWorkout;
  profile?: Profile;
  run: (plan: DailyWorkout) => void;
}) {
  const [draft, set] = useState(plan.blocks);
  const [selected, check] = useState<boolean[]>([]);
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
    check((old) => draft.map((_, j) => (i === j ? on : !!old[j])));
  }
  if (editing !== null) {
    const { stage, exercises: list } = draft[editing];
    const update = (exercises: Exercise[]) =>
      set(draft.map((b, i) => (i === editing ? { stage, exercises } : b)));
    const time = workTime(list);
    const valid =
      list.length > 0 &&
      list.every(
        (ex) =>
          Number.isInteger(ex.seconds) && ex.seconds > 0 && ex.seconds <= 120,
      );
    return (
      <div className={s.editor}>
        <button onClick={() => edit(null)}>
          <ArrowLeft size={18} />К блокам
        </button>
        <h3>
          {stage} · {clock(time)}
        </h3>
        {list.length > 0 && (
          <>
            <p>
              Время работы без отдыха. Распределить поровну между упражнениями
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
            <div className={s.sub}>Порядок выполнения · 1–120 сек</div>
            {list.map((ex, i) => (
              <div className={s.row} key={i}>
                <span>
                  {i + 1}. {ex.name}
                </span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  inputMode="numeric"
                  aria-label={ex.name + ", секунд"}
                  value={ex.seconds || ""}
                  onChange={(e) =>
                    update(
                      list.map((x, j) =>
                        i === j ? { ...x, seconds: Number(e.target.value) } : x,
                      ),
                    )
                  }
                />
                <button
                  aria-label={"Убрать " + ex.name}
                  onClick={() => update(list.filter((_, j) => j !== i))}
                >
                  <X size={18} />
                </button>
              </div>
            ))}
            <button onClick={() => update([])}>Очистить список</button>
          </>
        )}
        <h3>Добавить упражнение</h3>
        {list.length < 100 ? (
          <Library
            profile={profile}
            stage={stage}
            pick={(ex) => update([...list, ex])}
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
      <p>Всего с отдыхом и переходами · {clock(total)}</p>
      <button
        className={s.action}
        disabled={
          !blocks.length ||
          blocks.some(
            (b) =>
              !b.exercises.length ||
              b.exercises.some(
                (e) =>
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
