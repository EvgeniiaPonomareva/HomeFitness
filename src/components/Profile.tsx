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
function Weights({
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
  const [step, go] = useState(settings ? 6 : 0);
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
    const issue = problem(p, step);
    if (issue) {
      warn(issue);
      return;
    }
    if (step < 6) {
      go(editing ? 6 : step + 1);
      edit(false);
      return;
    }
    if (!validProfile(p)) {
      warn("Проверь выбранные значения.");
      return;
    }
    pending(true);
    try {
      await save(p);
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
        <div aria-label={"Шаг " + (step + 1) + " из 6"} className={s.track}>
          {steps.map((x, i) => (
            <i key={x} className={i <= step ? s.on : ""} />
          ))}
        </div>
      )}
      {step < 6 && <small>Шаг {step + 1} из 6</small>}
      <h1>{steps[step] ?? "Мой профиль"}</h1>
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
            <fieldset>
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
            <fieldset>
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
          steps.map((title, i) => (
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
                {title}
                <small>{details[i].join(" · ")}</small>
              </span>
              <Pencil size={17} />
            </button>
          ))}
      </section>
      {error && <p role="alert">{error}</p>}
      <footer>
        {step < 6 && (step > 0 || editing) && (
          <button
            onClick={() => {
              go(editing ? 6 : step - 1);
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
    </main>
  );
}
