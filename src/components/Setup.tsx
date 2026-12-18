import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Layers, Dumbbell } from "lucide-react";
import { choices, withGear, type Profile } from "../domain/profile";
import { catalog, type DailyWorkout } from "../domain/workout";
import { personalize } from "../domain/personal";
import {
  answerError,
  blockMinutes,
  path,
  selected,
  titles,
  type Setup as Draft,
} from "../domain/setup";
import { Library } from "./Builder";
import { Weights } from "./Profile";
import base from "./Profile.module.css";
import s from "./Setup.module.css";

export default function Setup({
  draft,
  write,
  finish,
  guest,
  seed,
  previous,
  load,
  reminders,
  failed,
}: {
  draft: Draft;
  write: (next: Draft) => void;
  finish: (answers: Profile, register: boolean) => Promise<void>;
  guest: boolean;
  seed: DailyWorkout;
  previous: string[];
  load: number;
  reminders: React.ReactNode;
  failed: boolean;
}) {
  const { step, solo, answers: p } = draft;
  const steps = path(solo, draft.restarting),
    pos = steps.indexOf(step);
  const welcome = step === "welcome";
  const number = pos + (draft.restarting ? 1 : 0);
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
    warn("");
  }, [step]);
  function change(delta: Partial<Draft>) {
    warn("");
    write({ ...draft, ...delta });
  }
  function patch(delta: Partial<Profile>) {
    change({ answers: { ...p, ...delta } });
  }
  function option(text: string, on: boolean, click: () => void) {
    return (
      <button key={text} aria-pressed={on} onClick={click}>
        {text}
        {on && <Check size={18} />}
      </button>
    );
  }
  function multi(
    key: "goals" | "gear" | "bands" | "focus" | "limits" | "days",
    none?: string,
  ) {
    const a = p[key];
    function set(items: string[]) {
      patch(key === "gear" ? withGear(p, items) : { [key]: items });
    }
    return (
      <div className={key === "days" ? s.days : s.options}>
        {none && option(none, !a.length, () => set([]))}
        {choices[key].map((item) =>
          option(item, a.includes(item), () =>
            set(a.includes(item) ? a.filter((x) => x !== item) : [...a, item]),
          ),
        )}
      </div>
    );
  }
  async function next(register = false) {
    const issue = answerError(draft);
    if (issue) return warn(issue);
    if (step !== "preview") return change({ step: steps[pos + 1] });
    wait(true);
    try {
      await finish({ ...p, soloId: solo ? p.soloId : null }, register);
    } catch {
      warn("Не удалось сохранить ответы. Попробуй ещё раз.");
      wait(false);
    }
  }
  const item = selected(p);
  const preview =
    step === "preview" && !solo ? personalize(seed, p, load, previous) : null;
  const durations = preview ? blockMinutes(preview.budgets, p.minutes) : [];
  return (
    <main className={base.page + " " + s.setup}>
      {welcome ? (
        <div className={s.logo}>
          <img src={import.meta.env.BASE_URL + "icon.svg"} width="36" alt="" />
          HomeFitness
        </div>
      ) : (
        <header>
          <button
            disabled={busy || pos === 0}
            onClick={() => change({ step: steps[pos - 1] })}
          >
            <ArrowLeft size={18} />
            Назад
          </button>
          <span>
            {number} из {draft.restarting ? steps.length : steps.length - 1}
          </span>
          <button disabled={busy} onClick={() => change({ skipped: true })}>
            {draft.restarting ? "Отмена" : "Позже"}
          </button>
        </header>
      )}
      {!welcome && (
        <progress
          value={number}
          max={draft.restarting ? steps.length : steps.length - 1}
          aria-label="Настройка"
        />
      )}
      <div className={s.body} key={step}>
        {step === "welcome" && <div className={s.landscape} />}
        <h1>{titles[step]}</h1>
        {step === "welcome" && (
          <p>
            Подберём упражнения под твои цели, расписание и инвентарь. Настройка
            займёт около минуты.
          </p>
        )}
        {step === "format" && (
          <div className={s.options}>
            {[false, true].map((one) => (
              <button
                key={String(one)}
                aria-pressed={one === solo}
                onClick={() =>
                  change({
                    solo: one,
                    answers: {
                      ...p,
                      minutes: one ? 30 : p.minutes,
                      soloId: one ? p.soloId : null,
                    },
                  })
                }
              >
                {one ? <Dumbbell /> : <Layers />}
                <span>
                  {one ? "Одно упражнение" : "Полная тренировка"}
                  <small>
                    {one
                      ? "Начнём с пробного подхода и подберём нагрузку."
                      : "Разминка, силовой блок и заминка."}
                  </small>
                </span>
                {solo === one && <Check size={18} />}
              </button>
            ))}
          </div>
        )}
        {step === "goals" && (
          <>
            <p>Можно выбрать несколько целей.</p>
            {multi("goals")}
          </>
        )}
        {step === "level" && (
          <div className={s.options}>
            {choices.level.map((x) =>
              option(x, p.level === x, () => patch({ level: x })),
            )}
          </div>
        )}
        {step === "focus" && multi("focus", "Всё тело")}
        {step === "limits" && multi("limits", "Без ограничений")}
        {step === "gear" && (
          <>
            {multi("gear", "Без инвентаря")}
            {p.gear.includes("Гантели") && (
              <Weights
                title="Гантели"
                values={p.dumbbells}
                change={(dumbbells) => patch({ dumbbells })}
              />
            )}
            {p.gear.includes("Резинки") && (
              <>
                <h2>Сопротивление резинок</h2>
                {multi("bands")}
              </>
            )}
            {p.gear.includes("Утяжелители") && (
              <Weights
                title="Утяжелители"
                values={p.ankles}
                change={(ankles) => patch({ ankles })}
              />
            )}
          </>
        )}
        {step === "exercise" &&
          (item ? (
            <button
              className={s.chosen}
              onClick={() => patch({ soloId: null })}
            >
              {item.name} · Изменить
            </button>
          ) : (
            <Library
              profile={p}
              pick={(ex) => patch({ soloId: catalog.indexOf(ex) })}
            />
          ))}
        {step === "days" && multi("days")}
        {step === "minutes" && (
          <>
            <div className={s.days}>
              {[10, 15, 20, 25, 30, 45, 60].map((n) =>
                option(n + " мин", n === p.minutes, () =>
                  patch({ minutes: n }),
                ),
              )}
            </div>
            <label>
              Своё время, мин
              <input
                type="number"
                min={10}
                max={120}
                value={p.minutes || ""}
                onChange={(e) => patch({ minutes: +e.target.value })}
              />
            </label>
          </>
        )}
        {step === "alerts" && (
          <>
            <p>
              Открой настройки ниже, чтобы включить уведомления. Можно сделать
              это позже в профиле.
            </p>
            {reminders}
          </>
        )}
        {step === "preview" && (
          <>
            <div className={s.plan}>
              {solo && <strong>{item?.name}</strong>}
              <dl className={s.summary}>
                <dt>{p.goals.length === 1 ? "Цель" : "Цели"}</dt>
                <dd>{p.goals.join(", ")}</dd>
                <dt>Уровень</dt>
                <dd>{p.level}</dd>
                <dt>Расписание</dt>
                <dd>
                  {choices.days.filter((d) => p.days.includes(d)).join(", ")}
                </dd>
                {preview && (
                  <>
                    <dt>Длительность</dt>
                    <dd>{p.minutes} мин</dd>
                  </>
                )}
              </dl>
              {preview ? (
                <>
                  <hr />
                  <b>Структура тренировки</b>
                  <dl className={s.summary}>
                    {preview.plan.blocks.map((b, i) => (
                      <div key={b.stage}>
                        <dt>{b.stage}</dt>
                        <dd>{durations[i]} мин</dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : (
                <p>
                  Сначала один пробный подход. Дальше учтём твой результат и
                  отзывы.
                </p>
              )}
            </div>
            <p>
              {draft.restarting
                ? "Напоминания можно изменить в профиле."
                : guest
                  ? "Без регистрации профиль останется на этом устройстве. С аккаунтом он будет доступен и на других."
                  : "Ответы можно изменить в профиле."}
            </p>
          </>
        )}
      </div>
      <div className={s.bottom}>
        {failed && <small>Черновик не сохраняется на устройстве.</small>}
        {error && <p role="alert">{error}</p>}
        <button className={s.primary} disabled={busy} onClick={() => next()}>
          {welcome
            ? "Начать настройку"
            : step === "preview"
              ? draft.restarting
                ? "Сохранить настройки"
                : guest
                  ? "Продолжить без регистрации"
                  : "К тренировке"
              : "Продолжить"}
          <ArrowRight size={18} />
        </button>
        {guest && welcome && <a href="#login">Уже есть аккаунт? Войти</a>}
        {guest && !draft.restarting && step === "preview" && (
          <button disabled={busy} onClick={() => next(true)}>
            Создать аккаунт
          </button>
        )}
        {welcome && (
          <button onClick={() => change({ skipped: true })}>Пропустить</button>
        )}
      </div>
    </main>
  );
}
