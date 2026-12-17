import { ChevronDown, Zap } from "lucide-react";
import { hamster, parts } from "../domain/hamster";
import type { useCalendar } from "../data/calendar";
import s from "./Hamster.module.css";
export default function Hamster({
  calendar,
  date,
  rest,
}: {
  calendar: ReturnType<typeof useCalendar>;
  date: string;
  rest: boolean;
}) {
  const { levels, upper, lower, active, missed } = hamster(
    calendar.pet.journal,
    calendar.results,
    date,
  );
  const line = active?.length
    ? "Сегодня прокачали " + active.join(", ").toLowerCase() + "!"
    : active
      ? "Отлично позанимались!"
      : rest
        ? "Сегодня отдыхаем. Семечку?"
        : missed >= 3
          ? "Я соскучился! Как насчёт разминки?"
          : "Я уже надел повязку. Начнём?";
  return (
    <details className={s.pet}>
      <summary>
        <span
          className={s.portrait}
          style={{
            backgroundPosition:
              (upper ? "100%" : "0%") + " " + (lower ? "100%" : "0%"),
          }}
        />
        <span>
          <strong>
            Хомыч <Zap size={15} fill="currentColor" />
          </strong>
          {line}
        </span>
        <ChevronDown size={18} />
      </summary>
      <div className={s.stats}>
        {parts.map((part) => (
          <div key={part}>
            <span>{part}</span>
            <progress max={10} value={levels[part]} aria-label={part} />
            <b>{levels[part]}/10</b>
          </div>
        ))}
        <p>
          За день каждая зона получает один уровень за выполненные упражнения на
          неё. С третьего пропуска подряд теряю по уровню за каждый пропуск. Дни
          отдыха не считаются.
        </p>
        <small>
          {calendar.pet.failed
            ? "Не удалось сохранить прогресс Хомыча."
            : "Прогресс Хомыча хранится на этом устройстве."}
        </small>
      </div>
    </details>
  );
}
