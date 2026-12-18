import { nextReminder } from "../domain/motivation";
import type { Rewards } from "../domain/rewards";
import { useState, useEffect } from "react";
import { Bell } from "lucide-react";
import {
  updateMotivation,
  readOptions,
  enable,
  disable,
  supported,
} from "../data/reminders";
import type { Account } from "../data/cloud";
import s from "./Reminders.module.css";
export default function Reminders({
  game,
  account,
  days,
  completed,
}: {
  game: Rewards;
  account: Account | null;
  days: string[];
  completed?: string;
}) {
  const [saved, setSaved] = useState(readOptions);
  const own = saved?.owner === (account?.owner ?? "guest") ? saved : null;
  const [time, setTime] = useState(own?.times[0] ?? "09:00");
  const [late, setLate] = useState(own?.times[1] ?? "19:00");
  const [second, toggle] = useState(!!own?.times[1]);
  const [returning, setReturning] = useState(
    own?.motivation?.returning ?? !saved,
  );
  const [progress, setProgress] = useState(own?.motivation?.progress ?? false);
  const [busy, working] = useState(false);
  const [message, tell] = useState("");
  const denied = supported() && Notification.permission === "denied";
  const [now, refresh] = useState(() => new Date());
  useEffect(() => {
    const tick = () => refresh(new Date());
    const interval = setInterval(tick, 15000);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", tick);
    };
  }, []);
  const next =
    own && !denied && supported()
      ? nextReminder(now, days, own.times, completed)
      : undefined;
  async function change(off: boolean) {
    if (
      !off &&
      (!time || (second && (!late || late <= time || late < "17:00")))
    ) {
      tell(
        "Укажи основное время. Вечернее должно быть позже основного и не раньше 17:00.",
      );
      return;
    }
    refresh(new Date());
    working(true);
    tell("");
    try {
      if (off && saved) {
        await disable(saved);
        setSaved(null);
        tell("Напоминания выключены.");
      } else {
        const options = await enable(
          account,
          days,
          second ? [time, late] : [time],
          { returning, progress },
          completed,
        );
        setSaved(options);
        await updateMotivation(options.owner, game, options);
        tell("Напоминания настроены на этом устройстве.");
      }
    } catch {
      tell(
        "Не удалось изменить напоминания. Проверь разрешение на уведомления и подключение к интернету.",
      );
    } finally {
      working(false);
    }
  }
  return (
    <details className={s.card} onToggle={() => refresh(new Date())}>
      <summary>
        <Bell size={18} />
        Напоминания{" "}
        <small>{own && !denied ? own.times.join(" · ") : "Выкл."}</small>
      </summary>
      {next && (
        <p>
          <strong>
            Ближайшее напоминание —{" "}
            {next.toLocaleString("ru", {
              weekday: "long",
              day: "numeric",
              month: "long",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </strong>
        </p>
      )}
      {!supported() ? (
        <p>
          На iPhone с iOS 16.4 или новее открой сайт в браузере, нажми
          «Поделиться» → «На экран Домой» и запусти приложение с иконки. На
          других устройствах нужен браузер с Web Push.
        </p>
      ) : denied ? (
        <p>Разреши уведомления в настройках устройства или браузера.</p>
      ) : (
        <>
          <p>
            Только в дни тренировок ({days.join(", ")}) по местному времени. Дни
            можно изменить в расписании профиля. После полной тренировки
            напоминания на этот день отменяются при синхронизации.
          </p>
          <label>
            Основное время
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
          <label>
            Повторить вечером
            <input
              type="checkbox"
              checked={second}
              onChange={(e) => toggle(e.target.checked)}
            />
          </label>
          {second && (
            <label>
              Вечернее время
              <input
                type="time"
                min="17:00"
                value={late}
                onChange={(e) => setLate(e.target.value)}
              />
            </label>
          )}
          <label>
            После перерыва
            <input
              type="checkbox"
              checked={returning}
              onChange={(e) => setReturning(e.target.checked)}
            />
          </label>
          <label>
            Мой прогресс
            <input
              type="checkbox"
              checked={progress}
              onChange={(e) => setProgress(e.target.checked)}
            />
          </label>
          <p>
            Вместо обычного текста — приглашение вернуться после 7 дней без
            визита или прогресс недели и XP. Число уведомлений не изменится.
            Прогресс может быть виден на экране блокировки.
          </p>
          <p>
            Для отправки сохраняем подписку устройства, часовой пояс, расписание
            и отметку о выполнении. На этом устройстве действует одна подписка.
          </p>
          {saved && !own && (
            <p>
              Включение заменит подписку другого профиля на этом устройстве.
            </p>
          )}
          <button type="button" disabled={busy} onClick={() => change(false)}>
            {own ? "Сохранить напоминания" : "Включить уведомления"}
          </button>
        </>
      )}
      {saved && (
        <button type="button" disabled={busy} onClick={() => change(true)}>
          Отключить на устройстве
        </button>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
