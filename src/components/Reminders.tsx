import { useState } from "react";
import { Bell } from "lucide-react";
import { readOptions, enable, disable, supported } from "../data/reminders";
import type { Account } from "../data/cloud";
import s from "./Reminders.module.css";
export default function Reminders({
  account,
  days,
  completed,
}: {
  account: Account | null;
  days: string[];
  completed?: string;
}) {
  const [saved, setSaved] = useState(readOptions);
  const own = saved?.owner === (account?.owner ?? "guest") ? saved : null;
  const [time, setTime] = useState(own?.times[0] ?? "09:00");
  const [late, setLate] = useState(own?.times[1] ?? "19:00");
  const [second, toggle] = useState(!!own?.times[1]);
  const [busy, working] = useState(false);
  const [message, tell] = useState("");
  const denied = supported() && Notification.permission === "denied";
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
    working(true);
    tell("");
    try {
      if (off && saved) {
        await disable(saved);
        setSaved(null);
        tell("Напоминания выключены.");
      } else {
        setSaved(
          await enable(
            account,
            days,
            second ? [time, late] : [time],
            completed,
          ),
        );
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
    <details className={s.card}>
      <summary>
        <Bell size={18} />
        Напоминания{" "}
        <small>{own && !denied ? own.times.join(" · ") : "Выкл."}</small>
      </summary>
      {!supported() ? (
        <p>
          На iPhone с iOS 16.4 или новее открой сайт в Safari, нажми
          «Поделиться» → «На экран Домой» и запусти приложение с иконки. На
          других устройствах нужен браузер с Web Push.
        </p>
      ) : denied ? (
        <p>Разреши уведомления в настройках устройства или браузера.</p>
      ) : (
        <>
          <p>
            {days.join(" · ")} по местному времени. После полной тренировки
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
            {own ? "Обновить время" : "Включить уведомления"}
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
