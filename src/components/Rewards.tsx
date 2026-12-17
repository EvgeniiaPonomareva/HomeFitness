import {
  Flame,
  Award,
  Check,
  Lock,
  Trophy,
  Footprints,
  Music,
  CalendarCheck,
  Medal,
  Clock,
  Heart,
  TrendingUp,
  Flag,
  RotateCcw,
  ChevronRight,
} from "lucide-react";
import type { Rewards } from "../domain/rewards";
import s from "./Rewards.module.css";
const icons = [
  Footprints,
  Music,
  CalendarCheck,
  Medal,
  Clock,
  Heart,
  TrendingUp,
  Flag,
  RotateCcw,
];
function Level({ data: d }: { data: Rewards }) {
  return (
    <div className={s.level}>
      <div className={s.row}>
        <strong>
          <Award size={19} />
          {d.level}
        </strong>
        <b>{d.xp.toLocaleString("ru")} XP</b>
      </div>
      <div className={s.track}>
        <div style={{ width: d.percent + "%" }} />
      </div>
      <small>
        {d.next
          ? "До следующего уровня ещё " + (d.next - d.xp) + " XP"
          : "Высший уровень"}
      </small>
    </div>
  );
}
export function Dashboard({
  data: d,
  today,
}: {
  data: Rewards;
  today: string;
}) {
  const planned = d.week.filter((day) => day.planned);
  return (
    <div className={s.dashboard}>
      <a href="#calendar" className={s.week}>
        <div className={s.row}>
          <strong>
            Эта неделя{" "}
            {planned.length > 0 &&
              " · " +
                planned.filter((day) => day.full).length +
                " из " +
                planned.length}
          </strong>
          <b>
            <Flame size={17} /> Серия · {d.streak}
          </b>
        </div>
        <div className={s.days}>
          {d.week.map((day) => (
            <div
              key={day.date}
              aria-current={day.date === today ? "date" : undefined}
            >
              {day.label}
              <span
                className={
                  day.full
                    ? s.done
                    : day.partial
                      ? s.partial
                      : day.planned
                        ? s.plan
                        : undefined
                }
                aria-label={
                  day.full
                    ? "Выполнено"
                    : day.partial
                      ? "Частично"
                      : day.planned
                        ? "По плану"
                        : "Свободно"
                }
              >
                {day.full ? <Check size={17} /> : Number(day.date.slice(-2))}
              </span>
            </div>
          ))}
        </div>
      </a>
      <a href="#progress" className={s.goal}>
        <Level data={d} />
        <div className={s.reward}>
          <Trophy size={21} />
          <div>
            <strong>{d.nearest?.title ?? "Все награды получены"}</strong>
            <small>{d.nearest?.description}</small>
          </div>
          <ChevronRight size={17} />
        </div>
      </a>
    </div>
  );
}
export function Collection({ data: d }: { data: Rewards }) {
  return (
    <section className={s.collection}>
      <Level data={d} />
      <div className={s.row}>
        <h2>Достижения</h2>
        <b>
          {d.unlocked} из {d.badges.length}
        </b>
      </div>
      {d.badges.map((b, i) => {
        const Icon = icons[i];
        return (
          <div key={b.title} className={s.badge} data-earned={b.earned}>
            <span>
              <Icon size={21} />
            </span>
            <div>
              <strong>{b.title}</strong>
              <small>{b.description}</small>
            </div>
            {b.earned ? (
              <Check aria-label="Получено" size={18} />
            ) : b.goal > 1 ? (
              <small>
                {b.value}/{b.goal}
              </small>
            ) : (
              <Lock aria-label="Закрыто" size={15} />
            )}
          </div>
        );
      })}
      <details>
        <summary>Как начисляются XP?</summary>
        <p>
          Полный день — 100 XP, частичный — 30 XP. За выполнение недельного
          плана — 50 XP, за каждую награду — 20 XP. Учитывается лучший результат
          дня.
        </p>
        <p>
          Серия и недельные бонусы рассчитываются по текущему расписанию из
          профиля. Дни отдыха не прерывают серию. После изменения расписания
          результаты пересчитываются.
        </p>
      </details>
    </section>
  );
}
