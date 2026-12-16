import Account from "./Account";
import { cloud } from "../data/cloud";
import { readPlan, writePlan } from "../data/plans";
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
import { duration, generate, type DailyWorkout } from "../domain/workout";
import s from "./App.module.css";

const icons = [Sun, Zap, Dumbbell, Wind];
const today = () => new Date().toLocaleDateString("sv-SE");

export default function App() {
  const [owner, setOwner] = useState(cloud ? "" : "guest");
  const [date, setDate] = useState(today);
  useEffect(() => {
    const listener = cloud?.auth.onAuthStateChange((_, session) =>
      setOwner(session?.user.id ?? "guest"),
    );
    const refresh = () => setDate(today());
    const interval = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      listener?.data.subscription.unsubscribe();
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return owner ? (
    <Today key={owner + date} owner={owner} date={date} />
  ) : (
    <p>Загрузка…</p>
  );
}
function Today({ owner, date }: { owner: string; date: string }) {
  const [plan, setPlan] = useState<DailyWorkout>();
  const [expanded, setExpanded] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void readPlan(owner, date).then((p) => {
      if (active) setPlan(p);
    });
    return () => {
      active = false;
    };
  }, [owner, date]);
  useEffect(() => {
    if (plan) void writePlan(owner, plan).then((ok) => setFailed(!ok));
  }, [owner, plan]);
  if (!plan) return <p>Загрузка тренировки…</p>;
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
      <Account owner={owner} plan={plan} replace={setPlan} />
      {failed && <p role="status">Не удалось сохранить план на устройстве.</p>}
      <section className={s.hero}>
        <h1>Тренировка дня</h1>
        <div>
          <Clock3 size={19} />
          {duration(all)} мин <Layers size={19} />
          {all.length} упражнений
        </div>
        <button onClick={() => setPlan(generate(date, plan))}>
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
