import { Plus, Play } from "lucide-react";
import { Collection } from "./Rewards";
import type { Rewards } from "../domain/rewards";
import { useState } from "react";
import { choices } from "../domain/profile";
import { catalog, stages, type Exercise } from "../domain/workout";
import { equipmentLabel } from "../domain/personal";
import { activity, searchExercises } from "../domain/sections";
import { clock } from "../domain/timer";
import type { Results } from "../domain/calendar";
import { loadStep, type Ratings } from "../domain/progress";
import ExerciseGuide from "./ExerciseGuide";
import s from "./Sections.module.css";
export function Exercises({
  run,
  add,
  open,
}: {
  run?: (id: number) => void;
  add: (ex: Exercise, index: number, draft: boolean) => boolean;
  open: (draft: boolean) => void;
}) {
  const [picked, pick] = useState<Exercise>();
  const [draft, setDraft] = useState(false);
  const [block, choose] = useState(0);
  const [message, notify] = useState("");
  const blocks = stages.filter((x) => x !== "Зарядка");
  const [query, search] = useState("");
  const [stage, setStage] = useState("");
  const [gear, setGear] = useState("");
  const [focus, setFocus] = useState("");
  const list = searchExercises(query, stage, gear, focus);
  return (
    <main className={s.page}>
      <h1>Упражнения</h1>
      <input
        type="search"
        aria-label="Поиск упражнений"
        placeholder="Найти упражнение"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className={s.filters}>
        <select
          aria-label="Блок"
          value={stage}
          onChange={(e) => setStage(e.target.value)}
        >
          <option value="">Блок</option>
          {stages
            .filter((x) => x !== "Зарядка")
            .map((x) => (
              <option key={x}>{x}</option>
            ))}
        </select>
        <select
          aria-label="Инвентарь"
          value={gear}
          onChange={(e) => setGear(e.target.value)}
        >
          <option value="">Инвентарь</option>
          {["Без инвентаря", ...choices.gear].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          aria-label="Мышцы"
          value={focus}
          onChange={(e) => setFocus(e.target.value)}
        >
          <option value="">Мышцы</option>
          {choices.focus.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div className={s.summary}>
        <span role="status">Найдено · {list.length}</span>
        {(query || stage || gear || focus) && (
          <button
            onClick={() => {
              search("");
              setGear("");
              setFocus("");
              setStage("");
            }}
          >
            Сбросить
          </button>
        )}
      </div>
      {list.length ? (
        <ul className={s.list}>
          {list.map((ex) => (
            <li key={ex.name}>
              <div className={s.exercise}>
                <ExerciseGuide
                  name={ex.name}
                  equipment={equipmentLabel(ex.name)}
                />
                <div className={s.icons}>
                  <button
                    aria-label={"Добавить в тренировку — " + ex.name}
                    title="Добавить в тренировку"
                    aria-expanded={picked === ex}
                    onClick={() => {
                      pick(picked === ex ? undefined : ex);
                      choose(
                        Math.max(
                          0,
                          blocks.findIndex((x) => x === ex.stage),
                        ),
                      );
                      notify("");
                    }}
                  >
                    <Plus size={21} />
                  </button>
                  <button
                    aria-label={"Выполнить сейчас — " + ex.name}
                    title="Выполнить сейчас"
                    disabled={!run}
                    onClick={() => run?.(catalog.indexOf(ex))}
                  >
                    <Play size={18} fill="currentColor" />
                  </button>
                </div>
              </div>
              {picked === ex && (
                <div className={s.picker}>
                  {message ? (
                    <>
                      <span role="status">{message}</span>
                      <button onClick={() => open(draft)}>
                        Открыть тренировку →
                      </button>
                    </>
                  ) : (
                    <>
                      <select
                        aria-label="Тренировка"
                        value={Number(draft)}
                        onChange={(e) => setDraft(e.target.value === "1")}
                      >
                        <option value="0">Тренировка дня</option>
                        <option value="1">Черновик в конструкторе</option>
                      </select>
                      <select
                        aria-label="Куда добавить"
                        value={block}
                        onChange={(e) => choose(Number(e.target.value))}
                      >
                        {blocks.map((x, i) => (
                          <option key={x} value={i}>
                            {x}
                          </option>
                        ))}
                      </select>
                      <div className={s.actions}>
                        <button onClick={() => pick(undefined)}>Отмена</button>
                        <button
                          onClick={() => {
                            if (add(ex, block, draft))
                              notify(
                                "Добавлено · " +
                                  (draft
                                    ? "Черновик в конструкторе"
                                    : "Тренировка дня") +
                                  " · " +
                                  blocks[block],
                              );
                            else window.alert("В блоке уже 100 упражнений");
                          }}
                        >
                          Добавить
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>Попробуй изменить запрос или фильтры.</p>
      )}
    </main>
  );
}
const signed = (n: number) => (n > 0 ? "+" + n : String(n));
export function Progress({
  game,
  results,
  ratings,
  today,
  message,
}: {
  game: Rewards;
  results: Results;
  ratings: Ratings;
  today: string;
  message: string;
}) {
  const { days, full, partial, step } = activity(results, ratings, today);
  return (
    <main className={s.page}>
      <h1>Прогресс</h1>
      <div className={s.stats}>
        <div>
          <strong>{full}</strong>Выполнено
        </div>
        <div>
          <strong>{partial}</strong>Частично
        </div>
        <div>
          <strong>{signed(step)}</strong>Нагрузка
        </div>
      </div>
      <p>
        За каждый день учтён лучший результат. Нагрузка показана в шагах от
        начального уровня.
      </p>
      {message && <p role="status">{message}</p>}
      <Collection data={game} />
      <h2>История по дням</h2>
      {!days.length ? (
        <div className={s.empty}>
          Здесь появятся результаты после первой тренировки.
          <a href="#today">К тренировке дня</a>
        </div>
      ) : (
        <ul className={s.list}>
          {days.map((day) => {
            const result = results[day];
            const before = loadStep(ratings, day);
            const after = loadStep(ratings, day + "T");
            return (
              <li key={day} className={s.record}>
                <strong>
                  {new Date(day + "T12:00").toLocaleDateString("ru", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </strong>
                {result && (
                  <div>
                    {result.done === result.total ? "Выполнено" : "Частично"} ·{" "}
                    {result.done} из {result.total} · {clock(result.seconds)}
                  </div>
                )}
                {day in ratings && (
                  <div>
                    {
                      ["Слишком тяжело", "В самый раз", "Слишком легко"][
                        ratings[day] + 1
                      ]
                    }
                    {before !== after &&
                      " · Нагрузка " + signed(before) + " → " + signed(after)}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
