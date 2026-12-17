import { catalog } from "../domain/workout";
import { useState } from "react";
import { ChevronLeft, ChevronRight, ArrowLeft, Check } from "lucide-react";
import { labels, status, monthDays, type Results } from "../domain/calendar";
import { choices, type Profile } from "../domain/profile";
import { schedule } from "../domain/personal";
import type { Ratings } from "../domain/progress";
import { clock } from "../domain/timer";
import s from "./Calendar.module.css";

export default function Calendar({
  today,
  results,
  ratings,
  profile,
  message,
  back,
}: {
  today: string;
  results: Results;
  ratings: Ratings;
  profile?: Profile;
  message: string;
  back: () => void;
}) {
  const [selected, select] = useState(today);
  const { days, pad } = monthDays(selected);
  const date = new Date(selected + "T12:00");
  const state = (d: string) => status(d, today, results, ratings, profile);
  const current = state(selected);
  const result = results[selected];
  const planned = profile && selected >= today && schedule(selected, profile);
  const caption = (d: string) =>
    new Date(d + "T12:00").toLocaleDateString("ru", {
      day: "numeric",
      month: "long",
      weekday: "long",
    });
  const completed = days.filter((d) => state(d) === "complete").length;
  function shift(n: number) {
    const month = monthDays(selected, n);
    select(month.first.slice(0, 7) === today.slice(0, 7) ? today : month.first);
  }
  return (
    <main className={s.page}>
      <div className={s.top}>
        <button onClick={back} aria-label="К плану">
          <ArrowLeft />
        </button>
        <h1>Календарь</h1>
        <button onClick={() => select(today)}>Сегодня</button>
      </div>
      <section className={s.card}>
        <div className={s.top}>
          <button onClick={() => shift(-1)} aria-label="Предыдущий месяц">
            <ChevronLeft />
          </button>
          <h2 aria-live="polite">
            {date.toLocaleDateString("ru", { month: "long" })}{" "}
            {date.getFullYear()}
          </h2>
          <button onClick={() => shift(1)} aria-label="Следующий месяц">
            <ChevronRight />
          </button>
        </div>
        <div className={s.grid}>
          {choices.days.map((day) => (
            <span key={day}>{day}</span>
          ))}
          {days.map((day, i) => (
            <button
              key={day}
              style={i === 0 ? { gridColumnStart: pad + 1 } : undefined}
              className={s[state(day)]}
              aria-label={caption(day) + ", " + labels[state(day)]}
              aria-current={day === today ? "date" : undefined}
              aria-pressed={day === selected}
              onClick={() => select(day)}
            >
              {i + 1}
              {state(day) === "complete" ? <Check size={12} /> : <i />}
            </button>
          ))}
        </div>
        <div className={s.legend}>
          {(["planned", "complete", "partial", "rated"] as const).map((key) => (
            <span key={key} className={s[key]}>
              <i />
              {labels[key]}
            </span>
          ))}
        </div>
      </section>
      <section className={s.detail} aria-live="polite">
        <div>{caption(selected)}</div>
        <h2>
          {current === "empty" && selected >= today
            ? "Нет расписания"
            : labels[current]}
        </h2>
        {result && (
          <p>
            {result.done} из {result.total} упражнений · {clock(result.seconds)}
          </p>
        )}
        {selected in ratings && (
          <p>
            Оценка ·{" "}
            {
              ["Слишком тяжело", "В самый раз", "Слишком легко"][
                ratings[selected] + 1
              ]
            }
          </p>
        )}
        {planned && !planned.restDay && !result && (
          <p>
            {profile?.soloId != null ? (
              catalog[profile.soloId].name
            ) : (
              <>
                {planned.targets.join(" · ") || "Всё тело"} · {profile?.minutes}{" "}
                мин
              </>
            )}
          </p>
        )}
        {selected === today && (
          <button onClick={back}>
            К тренировке дня <ChevronRight size={18} />
          </button>
        )}
        {!profile && <a href="#profile">Настроить расписание</a>}
      </section>
      <p className={s.summary}>
        Дней с полной тренировкой за месяц — {completed}
      </p>
      {message && <p role="status">{message}</p>}
    </main>
  );
}
