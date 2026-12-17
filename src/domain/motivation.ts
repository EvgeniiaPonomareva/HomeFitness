import type { Rewards } from "./rewards";
export type Motivation = { returning: boolean; progress: boolean };
export function progressNote(game: Rewards) {
  const plan = game.week.filter((day) => day.planned);
  const done = plan.filter((day) => day.full).length;
  const remaining = game.next - game.xp;
  const level =
    remaining > 0 && remaining <= 100
      ? {
          id: "level-" + game.xp,
          text:
            "До следующего уровня осталось " +
            remaining +
            " XP. Продолжим в своём темпе?",
        }
      : undefined;
  const weekly =
    done > 0 && done < plan.length
      ? {
          id: game.week[0].date + "-" + done + "-" + plan.length,
          until: game.week[6].date,
          text:
            "На этой неделе уже " +
            done +
            " из " +
            plan.length +
            " тренировок. " +
            (plan.length - done === 1
              ? "До цели осталась одна!"
              : "Продолжим сегодня?"),
        }
      : undefined;
  return { weekly, level };
}

import { choices } from "./profile";
import { localDate } from "./calendar";
export function nextReminder(
  now: Date,
  days: string[],
  times: string[],
  completed?: string,
) {
  for (let offset = 0; offset <= 7; offset++) {
    const day = new Date(now);
    day.setDate(day.getDate() + offset);
    if (
      !days.includes(choices.days[(day.getDay() + 6) % 7]) ||
      completed === localDate(day)
    )
      continue;
    for (const time of times) {
      const [hour, minute] = time.split(":").map(Number);
      day.setHours(hour, minute, 0, 0);
      if (day > now) return day;
    }
  }
}
