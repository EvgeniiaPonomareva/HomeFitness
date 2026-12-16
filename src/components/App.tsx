import ExerciseGuide from "./ExerciseGuide";
import { useEffect, useState } from "react";
import {
  Sun,
  Wind,
  Dumbbell,
  Zap,
  Shuffle,
  Clock3,
  Layers,
  CalendarDays,
  ChevronDown,
} from "lucide-react";
import { catalog, duration, generate, loadWorkout } from "../domain/workout";
import s from "./App.module.css";

const icons = [Sun, Zap, Dumbbell, Wind];
const today = () => new Date().toLocaleDateString("sv-SE");

export default function App() {
  const [plan, setPlan] = useState(() => loadWorkout(today()));
  const [expanded, setExpanded] = useState(true);
  useEffect(() => {
    try {
      localStorage.setItem("catalog", JSON.stringify(catalog));
      localStorage.setItem("workout", JSON.stringify(plan));
    } catch {
      /* Continue in memory when storage is unavailable. */
    }
    const refresh = () => {
      const date = today();
      if (date !== plan.date) setPlan(loadWorkout(date));
    };
    const interval = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, [plan]);
  const all = plan.blocks.flatMap((b) => b.exercises);
  return (
    <main className={s.page}>
      <header>
        <img src={import.meta.env.BASE_URL + "icon.svg"} width="38" alt="" />
        HomeFitness
        <time dateTime={plan.date}>
          <CalendarDays size={17} />
          {new Date(plan.date + "T12:00").toLocaleDateString("ru", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </time>
      </header>
      <section className={s.hero}>
        <h1>Тренировка дня</h1>
        <div>
          <Clock3 size={19} />
          {duration(all)} мин <Layers size={19} />
          {all.length} упражнений
        </div>
        <button onClick={() => setPlan(generate(today(), plan))}>
          <Shuffle size={19} />
          Новая тренировка
        </button>
      </section>
      <div className={s.heading}>
        <h2>План тренировки</h2>
        <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? "Свернуть" : "Развернуть"} всё <ChevronDown size={16} />
        </button>
      </div>
      <div className={s.grid} aria-live="polite">
        {plan.blocks.map(({ stage, exercises }, i) => {
          const Icon = icons[i];
          return (
            <section key={stage}>
              <h3>
                <span>
                  <Icon size={22} />
                </span>
                {stage}
                <small>{duration(exercises)} мин</small>
              </h3>
              {expanded && (
                <ol>
                  {exercises.map((ex) => (
                    <li key={ex.name}>
                      <ExerciseGuide {...ex} />
                    </li>
                  ))}
                </ol>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}
