import {
  House,
  CalendarDays,
  Dumbbell,
  ChartNoAxesColumn,
  UserRound,
} from "lucide-react";
import s from "./Navigation.module.css";
const tabs = [
  ["#today", "Сегодня", House],
  ["#calendar", "Календарь", CalendarDays],
  ["#exercises", "Упражнения", Dumbbell],
  ["#progress", "Прогресс", ChartNoAxesColumn],
  ["#profile", "Профиль", UserRound],
] as const;
export default function Navigation({ route }: { route: string }) {
  const active = tabs.find(([href]) => href === route)?.[0] ?? "#today";
  return (
    <nav className={s.nav} aria-label="Основное меню">
      <div>
        {tabs.map(([href, title, Icon]) => (
          <a
            key={href}
            href={href}
            aria-current={active === href ? "page" : undefined}
            onClick={() => {
              if (active === href) window.scrollTo(0, 0);
            }}
          >
            <span>
              <Icon size={22} strokeWidth={2} aria-hidden />
            </span>
            {title}
          </a>
        ))}
      </div>
    </nav>
  );
}
