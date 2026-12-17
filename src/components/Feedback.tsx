import { useState } from "react";
import {
  canRate,
  loadStep,
  type Rating,
  type Ratings,
} from "../domain/progress";
import s from "./Feedback.module.css";
const options = [
  [1, "Слишком легко"],
  [0, "В самый раз"],
  [-1, "Слишком тяжело"],
] as const;
export default function Feedback({
  ratings,
  day,
  done,
  total,
  save,
  close,
}: {
  ratings: Ratings;
  day: string;
  done: number;
  total: number;
  save: (day: string, rating: Rating) => Promise<void>;
  close: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [selected, select] = useState<Rating>();
  const current = loadStep(ratings, day);
  const saved = ratings[day];
  const value = saved ?? selected;
  const next =
    value === undefined
      ? current
      : loadStep({ ...ratings, [day]: value }, day + "T");
  const explanation =
    next === current
      ? "Нагрузка останется прежней."
      : next > current
        ? "Со следующего дня силовой блок станет чуть сложнее."
        : "Со следующего дня силовой блок станет легче.";
  const buttons = (
    <div className={s.options}>
      {options
        .filter(([n]) => canRate(n, done, total))
        .map(([n, label]) => (
          <button
            key={n}
            disabled={busy || saved !== undefined}
            aria-pressed={value === n}
            onClick={() => select(n)}
          >
            {label}
          </button>
        ))}
    </div>
  );
  return (
    <div className={s.card}>
      {saved !== undefined ? (
        <>
          <h2>Оценка за день сохранена</h2>
          {buttons}
          <p>
            {options.find(([n]) => n === saved)?.[1]}. {explanation}
          </p>
        </>
      ) : (
        <>
          <h2>Как далась тренировка?</h2>
          {buttons}
          <p aria-live="polite">
            {selected === undefined
              ? done === total
                ? "Оцени нагрузку один раз за день. Можно пропустить."
                : "Оцени выполненную часть занятия. Можно пропустить."
              : explanation}
          </p>
          {error && (
            <p role="alert">Не удалось сохранить оценку. Попробуй ещё раз.</p>
          )}
          <button
            className={s.save}
            disabled={busy || selected === undefined}
            onClick={async () => {
              if (selected === undefined) return;
              setBusy(true);
              setError(false);
              try {
                await save(day, selected);
              } catch {
                setError(true);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Сохраняем…" : "Сохранить оценку"}
          </button>
        </>
      )}
      <button className={s.back} disabled={busy} onClick={close}>
        {saved === undefined
          ? "Пропустить и вернуться к плану"
          : "Вернуться к плану"}
      </button>
    </div>
  );
}
