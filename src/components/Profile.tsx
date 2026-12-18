import { Library } from "./Builder";
import { catalog } from "../domain/workout";
import { allowed } from "../domain/personal";
import { useState, useEffect } from "react";
import { ArrowLeft, Check, Pencil } from "lucide-react";
import {
  choices,
  initial,
  problem,
  rests,
  validProfile,
  weightOK,
  withGear,
  type Profile as Settings,
} from "../domain/profile";
import s from "./Profile.module.css";
const steps = [
  "Цели и подготовка",
  "Расписание",
  "Группы мышц",
  "Инвентарь",
  "Ограничения",
  "Отдых и звук",
];
const fmt = (n: number) => String(n).replace(".", ",") + " кг";
const toggle = <T,>(a: T[], v: T) =>
  a.includes(v) ? a.filter((x) => x !== v) : [...a, v];
export function Weights({
  title,
  values,
  change,
}: {
  title: string;
  values: number[];
  change: (v: number[]) => void;
}) {
  const [raw, setRaw] = useState("");
  const [error, setError] = useState(false);
  function add() {
    const n = Number(raw.replace(",", "."));
    if (!weightOK(n) || values.length >= 30) {
      setError(true);
      return;
    }
    change([...new Set([...values, n])].sort((a, b) => a - b));
    setRaw("");
    setError(false);
  }
  return (
    <fieldset>
      <legend>{title} · вес одного предмета</legend>
      <div className={s.options}>
        {[...new Set([0.5, 1, 1.5, 2, 2.5, 3, 5, ...values])]
          .sort((a, b) => a - b)
          .map((n) => (
            <button
              key={n}
              aria-pressed={values.includes(n)}
              onClick={() => change(toggle(values, n))}
            >
              {fmt(n)}
            </button>
          ))}
      </div>
      <div className={s.add}>
        <input
          aria-label={"Другой вес · " + title}
          inputMode="decimal"
          placeholder="Другой вес, кг"
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") add();
          }}
        />
        <button onClick={add}>Добавить</button>
      </div>
      {error && (
        <small role="alert">Укажи вес от 0,1 до 100 кг, до 30 значений.</small>
      )}
    </fieldset>
  );
}
export default function Profile({
  restart,
  reminders,
  leave,
  settings,
  back,
  save,
  busy,
  message,
  reload,
  guest,
}: {
  restart: () => void;
  reminders: React.ReactNode;
  leave: () => void;
  settings?: Settings;
  back: () => void;
  save: (v: Settings) => Promise<void>;
  busy: boolean;
  message: string;
  reload: () => Promise<void>;
  guest: boolean;
}) {
  const [p, set] = useState(settings ?? initial);
  const [solo, mode] = useState(settings?.soloId != null);
  const [changing, change] = useState(false);
  const selected = p.soloId == null ? undefined : catalog[p.soloId];
  const available = selected && allowed(selected.name, p);
  const format = (
    <fieldset>
      <legend>Формат тренировок</legend>
      <div className={s.options}>
        <button
          aria-pressed={!solo}
          onClick={() => {
            mode(false);
            warn("");
          }}
        >
          Полная тренировка
        </button>
        <button
          aria-pressed={solo}
          onClick={() => {
            mode(true);
            warn("");
          }}
        >
          Одно упражнение
        </button>
      </div>
      {solo && (
        <p>
          Сначала выполни один пробный подход. По результату приложение подберёт
          нагрузку и отдых, а дальше учтёт твои отзывы.
        </p>
      )}
    </fieldset>
  );
  const exercise = solo && (
    <fieldset>
      <legend>Моё упражнение</legend>
      {available && !changing ? (
        <button className={s.row} onClick={() => change(true)}>
          {selected.name}
          <Pencil size={17} />
        </button>
      ) : (
        <>
          {selected && !available && (
            <p>Упражнение не подходит под текущие настройки. Выбери другое.</p>
          )}
          <Library
            profile={p}
            pick={(ex) => {
              patch({ soloId: catalog.indexOf(ex) });
              change(false);
            }}
          />
        </>
      )}
    </fieldset>
  );
  const [step, go] = useState(settings ? 6 : 0);
  const visibleSteps = steps.filter((_, i) => !solo || i !== 2);
  const position = visibleSteps.indexOf(steps[step]) + 1;
  const [editing, edit] = useState(false);
  const [error, warn] = useState("");
  const [saving, pending] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
    warn("");
  }, [step]);
  function patch(v: Partial<Settings>) {
    set({ ...p, ...v });
    warn("");
  }
  function pick(
    key: "goals" | "days" | "focus" | "gear" | "bands" | "limits",
    label: string,
    none?: string,
  ) {
    const a = p[key];
    function update(next: string[]) {
      patch(key === "gear" ? withGear(p, next) : { [key]: next });
    }
    return (
      <fieldset>
        <legend>{label}</legend>
        <div className={s.options}>
          {none && (
            <button aria-pressed={!a.length} onClick={() => update([])}>
              {none}
            </button>
          )}
          {choices[key].map((item) => (
            <button
              key={item}
              aria-pressed={a.includes(item)}
              onClick={() => update(toggle(a, item))}
            >
              {item}
            </button>
          ))}
        </div>
      </fieldset>
    );
  }
  const details = [
    [p.level, ...p.goals],
    [p.minutes + " мин", ...choices.days.filter((d) => p.days.includes(d))],
    p.focus.length ? p.focus : ["Всё тело"],
    p.gear.length
      ? p.gear.map((g) =>
          g === "Гантели"
            ? g + " " + p.dumbbells.map(fmt).join(", ")
            : g === "Утяжелители"
              ? g + " " + p.ankles.map(fmt).join(", ")
              : g === "Резинки"
                ? g + " · " + p.bands.join(", ")
                : g,
        )
      : ["Без инвентаря"],
    p.limits.length ? p.limits : ["Без ограничений"],
    [p.rest + " сек", p.sound ? "Со звуком" : "Без звука"],
  ];
  async function next() {
    if (solo && (step === 5 || step === 6) && (!available || changing)) {
      warn("Выбери одно упражнение из списка.");
      return;
    }
    const issue = problem(p, step);
    if (issue) {
      warn(issue);
      return;
    }
    if (step < 6) {
      go(editing ? 6 : solo && step === 1 ? 3 : step + 1);
      edit(false);
      return;
    }
    if (!validProfile(p)) {
      warn("Проверь выбранные значения.");
      return;
    }
    pending(true);
    try {
      await save({ ...p, soloId: solo ? p.soloId : null });
      back();
    } catch {
      warn("Не удалось сохранить профиль. Проверь доступ к хранилищу.");
    } finally {
      pending(false);
    }
  }
  return (
    <main className={s.page}>
      <header>
        <button onClick={back}>
          <ArrowLeft size={18} />К тренировке
        </button>
        {guest ? (
          <a href="#login" className={s.login}>
            Войти
          </a>
        ) : (
          <button onClick={leave}>Выйти</button>
        )}
      </header>
      {step < 6 && (
        <div
          aria-label={"Шаг " + position + " из " + visibleSteps.length}
          className={s.track}
        >
          {visibleSteps.map((x, i) => (
            <i key={x} className={i < position ? s.on : ""} />
          ))}
        </div>
      )}
      {step < 6 && (
        <small>
          Шаг {position} из {visibleSteps.length}
        </small>
      )}
      <h1>
        {solo && step === 5
          ? "Упражнение и звук"
          : (steps[step] ?? "Мой профиль")}
      </h1>
      <p>
        {
          [
            "Можно выбрать несколько целей.",
            "Когда тебе удобно заниматься?",
            "Каким зонам уделить больше внимания?",
            "Отметь всё, что есть дома.",
            "Какие движения исключить при подборе?",
            "Эти настройки применятся при следующем запуске.",
            guest
              ? "Профиль хранится на этом устройстве."
              : "Настройки синхронизируются с аккаунтом.",
          ][step]
        }
      </p>
      {(step === 0 || step === 6) && format}
      {(step === 5 || step === 6) && exercise}
      {step === 6 &&
        (reminders ?? (
          <p>После сохранения профиля здесь можно включить напоминания.</p>
        ))}
      {message && (
        <aside>
          {message}
          <button
            disabled={busy}
            onClick={() => {
              if (confirm("Заменить местные настройки облачной версией?"))
                void reload()
                  .then(back)
                  .catch(() => warn("Проверь соединение."));
            }}
          >
            Загрузить из облака
          </button>
        </aside>
      )}
      <section>
        {step === 0 && (
          <>
            {pick("goals", "Цели")}
            <fieldset>
              <legend>Уровень подготовки</legend>
              <div className={s.options}>
                {choices.level.map((level) => (
                  <button
                    key={level}
                    aria-pressed={p.level === level}
                    onClick={() => patch({ level })}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </fieldset>
          </>
        )}
        {step === 1 && (
          <>
            {pick("days", "Дни недели")}
            <fieldset hidden={solo}>
              <legend>Длительность с отдыхом</legend>
              <div className={s.options}>
                {[10, 15, 20, 25, 30, 45, 60].map((minutes) => (
                  <button
                    key={minutes}
                    aria-pressed={minutes === p.minutes}
                    onClick={() => patch({ minutes })}
                  >
                    {minutes} мин
                  </button>
                ))}
              </div>
              <label>
                Своё время, мин
                <input
                  type="number"
                  min="10"
                  max="120"
                  value={p.minutes || ""}
                  onChange={(e) => patch({ minutes: +e.target.value })}
                />
              </label>
            </fieldset>
          </>
        )}
        {step === 2 && pick("focus", "Приоритет", "Всё тело")}
        {step === 3 && (
          <>
            {pick("gear", "Доступно дома", "Без инвентаря")}
            {p.gear.includes("Гантели") && (
              <Weights
                title="Гантели"
                values={p.dumbbells}
                change={(dumbbells) => patch({ dumbbells })}
              />
            )}
            {p.gear.includes("Резинки") &&
              pick("bands", "Сопротивление резинок")}
            {p.gear.includes("Утяжелители") && (
              <Weights
                title="Утяжелители"
                values={p.ankles}
                change={(ankles) => patch({ ankles })}
              />
            )}
          </>
        )}
        {step === 4 && pick("limits", "Предпочтения", "Без ограничений")}
        {step === 5 && (
          <>
            <fieldset hidden={solo}>
              <legend>Между упражнениями</legend>
              <div className={s.options}>
                {rests.map((rest) => (
                  <button
                    key={rest}
                    aria-pressed={rest === p.rest}
                    onClick={() => patch({ rest })}
                  >
                    {rest} сек
                  </button>
                ))}
              </div>
              <p>Между блоками — не менее 30 секунд.</p>
            </fieldset>
            <button
              aria-pressed={p.sound}
              onClick={() => patch({ sound: !p.sound })}
            >
              Звуковые сигналы · {p.sound ? "вкл" : "выкл"}
            </button>
          </>
        )}
        {step === 6 &&
          steps.map((title, i) =>
            solo && i === 2 ? null : (
              <button
                className={s.row}
                key={title}
                aria-label={"Изменить · " + title}
                onClick={() => {
                  edit(true);
                  go(i);
                }}
              >
                <span>
                  {solo && i === 5 ? "Звук" : title}
                  <small>
                    {(solo && (i === 1 || i === 5)
                      ? details[i].slice(1)
                      : details[i]
                    ).join(" · ")}
                  </small>
                </span>
                <Pencil size={17} />
              </button>
            ),
          )}
      </section>
      {error && <p role="alert">{error}</p>}
      <footer>
        {step < 6 && (step > 0 || editing) && (
          <button
            onClick={() => {
              go(editing ? 6 : solo && step === 3 ? 1 : step - 1);
              edit(false);
            }}
          >
            {editing ? "К сводке" : "Назад"}
          </button>
        )}
        <button className={s.primary} disabled={busy || saving} onClick={next}>
          {step === 6 ? (
            <>
              <Check size={19} />
              Сохранить профиль
            </>
          ) : editing ? (
            "Готово"
          ) : step === 5 ? (
            "Проверить"
          ) : (
            "Далее"
          )}
        </button>
      </footer>
      <button className={s.skip} onClick={back}>
        {settings ? "Отменить изменения" : "Настроить позже"}
      </button>
      {step === 6 && (
        <button
          className={s.reset}
          disabled={busy || saving}
          onClick={() => {
            if (
              window.confirm(
                "Настроить тренировки заново?\n\nПосле сохранения новых ответов обновятся профиль и план на сегодня. История и оценки сохранятся. Если изменить дни занятий, серии и достижения могут пересчитаться.",
              )
            )
              restart();
          }}
        >
          Сбросить настройки
        </button>
      )}
    </main>
  );
}
