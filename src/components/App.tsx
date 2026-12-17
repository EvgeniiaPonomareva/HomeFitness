import Quick from "./Quick";
import { rewards } from "../domain/rewards";
import { Dashboard } from "./Rewards";
import Reminders from "./Reminders";
import { readOptions, register, updateMotivation } from "../data/reminders";
import Calendar from "./Calendar";
import type { useCalendar } from "../data/calendar";
import { loadStep, prescribe, type Ratings } from "../domain/progress";
import { personalize, equipmentLabel } from "../domain/personal";
import Profile from "./Profile";
import { useProfile } from "../data/profile";
import Navigation from "./Navigation";
import { Exercises, Progress } from "./Sections";
import Player from "./Player";
import { sequence, clock, remaining, start } from "../domain/timer";
import {
  currentAccount,
  remember,
  logout,
  type Account as Session,
} from "../data/cloud";
import Account from "./Account";
import { usePlan } from "../data/usePlan";
import ExerciseGuide from "./ExerciseGuide";
import { useEffect, useState } from "react";
import {
  Sun,
  Wind,
  Dumbbell,
  Zap,
  Play,
  Shuffle,
  Clock3,
  Layers,
  CalendarDays,
  ChevronDown,
} from "lucide-react";
import { duration, type DailyWorkout } from "../domain/workout";
import s from "./App.module.css";

const icons = [Sun, Zap, Dumbbell, Wind];
const today = () => new Date().toLocaleDateString("sv-SE");

export default function App() {
  const [account, setAccount] = useState<Session | null>();
  const [loginPage, showLogin] = useState(location.hash === "#login");
  const [loginFailed, setLoginFailed] = useState(false);
  useEffect(() => {
    const route = () => {
      showLogin(location.hash === "#login");
      setLoginFailed(false);
    };
    window.addEventListener("hashchange", route);
    void currentAccount()
      .then(setAccount)
      .catch(() => {
        setAccount(null);
        setLoginFailed(true);
        showLogin(true);
        history.replaceState(null, "", "#login");
      });
    return () => window.removeEventListener("hashchange", route);
  }, []);
  const owner = account?.owner ?? "guest";

  const [date, setDate] = useState(today);
  useEffect(() => {
    const refresh = () => setDate(today());
    const interval = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  if (account === undefined) return <p>Загрузка…</p>;
  if (loginPage && !account)
    return (
      <Account
        failed={loginFailed}
        signedIn={(session, registered) => {
          remember(session);
          history.replaceState(
            null,
            "",
            registered ? "#profile" : location.pathname,
          );
          setAccount(session);
          showLogin(false);
          setLoginFailed(false);
        }}
        back={() => {
          history.replaceState(null, "", location.pathname);
          showLogin(false);
          setLoginFailed(false);
        }}
      />
    );
  return (
    <Player account={account} key={owner} owner={owner}>
      {(launch, ratings, feedbackMessage, calendar) => (
        <Today
          key={date}
          ratings={ratings}
          calendar={calendar}
          feedbackMessage={feedbackMessage}
          account={account}
          leave={() => {
            if (account) logout(account);
            setAccount(null);
          }}
          date={date}
          launch={launch}
        />
      )}
    </Player>
  );
}
function Today({
  calendar,
  ratings,
  feedbackMessage,
  account,
  leave,
  date,
  launch,
}: {
  calendar: ReturnType<typeof useCalendar>;
  ratings: Ratings;
  feedbackMessage: string;
  launch: (
    plan: DailyWorkout,
    rest?: number,
    sound?: boolean,
    custom?: boolean,
  ) => void;
  account: Session | null;
  leave: () => void;
  date: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const {
    plan: seed,
    failed,
    status,
    busy,
    regenerate,
  } = usePlan(account, date);
  const profile = useProfile(account);
  const game = rewards(date, calendar.results, ratings, profile.settings?.days);
  const result = calendar.results[date];
  const completed = result && result.done === result.total ? date : undefined;
  const days = profile.settings?.days;
  useEffect(() => {
    function visit() {
      if (profile.ready && !profile.busy)
        void updateMotivation(account?.owner ?? "guest", game).catch(() =>
          setReminderError(true),
        );
    }
    visit();
    document.addEventListener("visibilitychange", visit);
    return () => document.removeEventListener("visibilitychange", visit);
  }, [
    account,
    calendar.results,
    ratings,
    days,
    date,
    profile.ready,
    profile.busy,
  ]);
  const [reminderError, setReminderError] = useState(false);
  useEffect(() => {
    const refresh = () => {
      const options = readOptions();
      if (!days || !options || options.owner !== (account?.owner ?? "guest"))
        return;
      void register(options, account, days, completed)
        .then(() => setReminderError(false))
        .catch(() => setReminderError(true));
    };
    refresh();
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, [days, account, completed]);
  useEffect(() => {
    function open(e: MessageEvent) {
      if (e.data === "homefitness-today") location.hash = "#today";
    }
    navigator.serviceWorker?.addEventListener("message", open);
    return () => navigator.serviceWorker?.removeEventListener("message", open);
  }, []);
  const [route, setRoute] = useState(location.hash);
  useEffect(() => {
    const change = () => {
      setRoute(location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  function back() {
    history.replaceState(null, "", location.pathname);
    setRoute("");
    window.scrollTo(0, 0);
  }
  return (
    <div className={s.shell}>
      {content()}
      <Navigation route={route} />
    </div>
  );
  function content() {
    if (route === "#exercises") return <Exercises />;
    if (route === "#progress")
      return (
        <Progress
          game={game}
          today={date}
          ratings={ratings}
          results={calendar.results}
          message={[calendar.message, feedbackMessage]
            .filter(Boolean)
            .join(" ")}
        />
      );
    if (route === "#calendar") {
      if (!profile.ready || profile.busy) return <p>Загрузка календаря…</p>;
      return (
        <Calendar
          today={date}
          ratings={ratings}
          results={calendar.results}
          profile={profile.settings}
          message={calendar.message}
          back={back}
        />
      );
    }
    if (route === "#profile") {
      if (!profile.ready || profile.busy) return <p>Загрузка профиля…</p>;
      return (
        <Profile
          reminders={
            days ? (
              <Reminders
                game={game}
                account={account}
                days={days}
                completed={completed}
              />
            ) : null
          }
          leave={() => {
            back();
            leave();
          }}
          {...profile}
          guest={!account}
          back={back}
        />
      );
    }
    if (!seed || !profile.ready || profile.busy)
      return <p>Загрузка тренировки…</p>;
    const solo = profile.settings?.soloId != null;
    const step = loadStep(ratings, date);
    const custom = profile.settings
      ? personalize(seed, profile.settings, step)
      : null;
    const plan: DailyWorkout = prescribe(custom?.plan ?? seed, step);
    const all = plan.blocks.flatMap((b) => b.exercises);
    return (
      <main className={s.page}>
        <header>
          <img src={import.meta.env.BASE_URL + "icon.svg"} width="38" alt="" />
          HomeFitness
        </header>
        {account && (
          <div role="status" className={s.note}>
            {status}
          </div>
        )}
        {reminderError && (
          <p className={s.note}>
            Не удалось синхронизировать напоминания. Проверь подключение.
          </p>
        )}
        {feedbackMessage && <p className={s.note}>{feedbackMessage}</p>}
        {profile.message && <p role="status">{profile.message}</p>}
        {failed && (
          <p role="status">Не удалось сохранить план на устройстве.</p>
        )}
        {!solo && (
          <section className={s.hero}>
            <time dateTime={plan.date}>
              <CalendarDays size={16} />
              {new Date(plan.date + "T12:00").toLocaleDateString("ru", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </time>
            <h1>{custom?.restDay ? "День отдыха" : "Тренировка дня"}</h1>
            {custom?.restDay && (
              <p>Следующее занятие — {custom.next}. Можно начать сегодня.</p>
            )}
            <div>
              <Clock3 size={19} />
              {clock(
                remaining(sequence(all, profile.settings?.rest), start(0)),
              )}{" "}
              <Layers size={19} />
              {all.length} интервалов
            </div>
            <button
              onClick={() =>
                launch(plan, profile.settings?.rest, profile.settings?.sound)
              }
            >
              <Play size={19} />
              Начать тренировку
            </button>
            <button className={s.shuffle} disabled={busy} onClick={regenerate}>
              <Shuffle size={19} />
              Новая тренировка
            </button>
          </section>
        )}
        <Quick
          restDay={custom?.restDay}
          plan={plan}
          profile={profile.settings ?? undefined}
          launch={launch}
          account={account}
          calendar={calendar}
        />
        <Dashboard data={game} today={date} />
        {!solo && (
          <>
            <div className={s.heading}>
              <h2>План тренировки</h2>
              <button
                aria-controls="daily-plan"
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? "Свернуть" : "Развернуть"} всё{" "}
                <ChevronDown size={16} />
              </button>
            </div>
            <div id="daily-plan" hidden={!expanded}>
              <p className={s.note}>
                {custom
                  ? "Паузы уже включены во время блоков."
                  : "Время блоков указано без пауз."}
              </p>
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
                        <small>
                          {custom
                            ? clock(custom.budgets[i])
                            : duration(exercises) + " мин"}
                        </small>
                      </h3>
                      {i === 2 && custom && (
                        <aside className={s.focus}>
                          <strong>
                            {custom.missed.length
                              ? custom.primary.join(" · ")
                              : custom.targets.join(" · ") || "Всё тело"}
                          </strong>
                          {custom.missed.map((group) => (
                            <p key={group}>
                              Для группы «{group}» пока нет подходящих
                              упражнений.
                            </p>
                          ))}
                          {custom.names.length === 1 && (
                            <p>
                              В этом блоке повторяется одно упражнение. При
                              усталости заверши блок раньше.
                            </p>
                          )}
                        </aside>
                      )}
                      {i === 2 && step !== 0 && (
                        <p className={s.note}>
                          Нагрузка {step > 0 ? "+" : ""}
                          {step}
                        </p>
                      )}
                      {expanded && (
                        <ol>
                          {exercises.map((ex, j) => (
                            <li key={j}>
                              <ExerciseGuide
                                {...ex}
                                equipment={equipmentLabel(
                                  ex.name,
                                  profile.settings,
                                  step,
                                )}
                              />
                            </li>
                          ))}
                        </ol>
                      )}
                    </section>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </main>
    );
  }
}
