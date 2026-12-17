import { Collection } from "./Rewards";
import type { Rewards } from "../domain/rewards";
import { useState } from "react";
import { choices } from "../domain/profile";
import { stages } from "../domain/workout";
import { equipmentLabel } from "../domain/personal";
import { activity, searchExercises } from "../domain/sections";
import { clock } from "../domain/timer";
import type { Results } from "../domain/calendar";
import { loadStep, type Ratings } from "../domain/progress";
import ExerciseGuide from "./ExerciseGuide";
import s from "./Sections.module.css";
export function Exercises() {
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
              <ExerciseGuide
                name={ex.name}
                equipment={equipmentLabel(ex.name)}
              />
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
