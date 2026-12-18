import { initial, problem, validProfile, type Profile } from "./profile";
import { catalog } from "./workout";
import { allowed } from "./personal";

export const titles = {
  welcome: "Тренировки в твоём ритме",
  format: "Как хочешь заниматься?",
  goals: "Чего хочешь достичь?",
  level: "Какая у тебя подготовка?",
  focus: "На чём сделать акцент?",
  limits: "Какие движения исключить?",
  gear: "Что есть дома?",
  exercise: "Выбери упражнение",
  days: "В какие дни удобно заниматься?",
  minutes: "Сколько времени есть на тренировку?",
  alerts: "Напоминать о занятиях?",
  preview: "Твоя программа готова",
};
export type Step = keyof typeof titles;
export type Setup = {
  restarting?: boolean;
  step: Step;
  solo: boolean;
  answers: Profile;
  skipped: boolean;
};
export const fresh: Setup = {
  step: "welcome",
  solo: false,
  answers: initial,
  skipped: false,
};
export function path(solo: boolean, restarting = false) {
  return (Object.keys(titles) as Step[])
    .filter((step) => !restarting || (step !== "welcome" && step !== "alerts"))
    .filter((step) =>
      solo ? step !== "minutes" && step !== "focus" : step !== "exercise",
    );
}
export function selected(p: Profile) {
  const item = p.soloId == null ? undefined : catalog[p.soloId];
  return item && allowed(item.name, p) ? item : undefined;
}
export function answerError({ step, answers: p, solo }: Setup) {
  switch (step) {
    case "goals":
      return p.goals.length ? "" : "Выбери хотя бы одну цель.";
    case "level":
      return problem(p, 0);
    case "gear":
      return problem(p, 3);
    case "exercise":
      return selected(p) ? "" : "Выбери подходящее упражнение.";
    case "days":
      return p.days.length ? "" : "Выбери хотя бы один день.";
    case "minutes":
      return problem(p, 1);
    case "preview":
      return validProfile(p) && (!solo || selected(p))
        ? ""
        : "Проверь ответы перед сохранением.";
    default:
      return "";
  }
}

// Round boundaries so the displayed minutes add up, including preparation.
export function blockMinutes(budgets: number[], total: number) {
  const warm = Math.round(budgets[0] / 60);
  const cool = Math.round(budgets[2] / 60);
  return [warm, total - warm - cool, cool];
}
