import { ReleaseNotice } from "./ReleaseNotice";
import { fresh } from "../domain/setup";
import Setup from "./Setup";
import { useSetup } from "../data/setup";
import { localProfile, profileOffline } from "../data/profile";
import Order from "./Order";
import { useEdits } from "../data/edits";
import { append, type Draft } from "../domain/edit";
import type { Exercise } from "../domain/workout";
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
import { feedbackOffline } from "../data/feedback";
import { usePlan, planOffline } from "../data/usePlan";
import ExerciseGuide from "./ExerciseGuide";
import { useEffect, useState } from "react";
import {
  CircleHelp,
  Sun,
  Wind,
  Dumbbell,
  Play,
  Shuffle,
  Clock3,
  Layers,
  CalendarDays,
  ChevronDown,
} from "lucide-react";
import { type DailyWorkout } from "../domain/workout";
import s from "./App.module.css";

const icons = [Sun, Dumbbell, Wind];
const today = () => new Date().toLocaleDateString("sv-SE");

export default function App() {
  const [account, setAccount] = useState<Session | null>();
  const [transfer, setTransfer] = useState(false);
  const [loginPage, showLogin] = useState(
    ["#login", "#register"].includes(location.hash),
  );
  const [loginFailed, setLoginFailed] = useState(false);
  useEffect(() => {
    const route = () => {
      showLogin(["#login", "#register"].includes(location.hash));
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
        register={location.hash === "#register"}
        failed={loginFailed}
        signedIn={async (session, registered) => {
          if (registered && transfer && location.hash === "#register") {
            try {
              const { settings } = await localProfile("guest");
              if (settings)
                await localProfile(session.owner, { settings, dirty: true });
            } catch {
              window.alert(
                "Профиль остался на устройстве. Не удалось перенести настройки в аккаунт.",
              );
            }
          }
          remember(session);
          history.replaceState(null, "", location.pathname);
          setAccount(session);
          setTransfer(false);
          showLogin(false);
          setLoginFailed(false);
        }}
        back={() => {
          history.replaceState(null, "", location.pathname);
          setTransfer(false);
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
          registerGuest={() => {
            setTransfer(true);
            location.hash = "#register";
          }}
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
  registerGuest,
  calendar,
  ratings,
  feedbackMessage,
  account,
  leave,
  date,
  launch,
}: {
  registerGuest: () => void;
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
  const edits = useEdits(account?.owner ?? "guest", date);
  const [undo, remember] = useState<DailyWorkout>();
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => remember(undefined), 8000);
    return () => clearTimeout(timer);
  }, [undo]);
  const [expanded, setExpanded] = useState(false);
  const {
    plan: seed,
    previous,
    playedToday,
    failed,
    status,
    busy,
    regenerate,
  } = usePlan(account, date);
  const profile = useProfile(account);
  const setup = useSetup(account?.owner ?? "guest");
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
  const draft = setup.draft;
  if (!profile.ready || !draft || (!profile.settings && profile.busy))
    return <p>Загрузка профиля…</p>;
  if (draft.restarting || (!profile.settings && !draft.skipped)) {
    if (!seed) return <p>Загрузка тренировки…</p>;
    return (
      <Setup
        draft={draft}
        seed={seed}
        previous={previous}
        guest={!account}
        load={loadStep(ratings, date)}
        failed={setup.failed}
        write={(next) => {
          if (next.skipped && draft.restarting) {
            setup.write();
            window.scrollTo(0, 0);
            return;
          }
          setup.write(next);
          if (next.skipped) back();
        }}
        reminders={
          <Reminders
            account={account}
            days={draft.answers.days}
            completed={completed}
            game={game}
          />
        }
        finish={async (answers, register) => {
          await profile.save(answers);
          if (draft.restarting) {
            remember(undefined);
            edits.save({ draft: edits.value?.draft });
          }
          setup.write();
          back();
          if (register) registerGuest();
        }}
      />
    );
  }
  return (
    <div className={s.shell}>
      {content()}
      <Navigation route={route} />
    </div>
  );
  function content() {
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
      if (!profile.settings)
        return (
          <main className={s.page}>
            <h1>Профиль</h1>
            <button
              className={s.configure}
              onClick={() => setup.write({ ...setup.draft!, skipped: false })}
            >
              Настроить тренировки
            </button>
            {account ? (
              <button onClick={leave}>Выйти</button>
            ) : (
              <button
                type="button"
                className={s.signIn}
                onClick={() => {
                  location.hash = "#login";
                }}
              >
                Войти
              </button>
            )}
          </main>
        );
      return (
        <Profile
          restart={() =>
            setup.write({ ...fresh, restarting: true, step: "format" })
          }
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
    if (!edits.value || !seed) return <p>Загрузка тренировки…</p>;
    const solo = profile.settings?.soloId != null && !edits.value.daily;
    const step = loadStep(ratings, date);
    const custom = personalize(
      seed,
      profile.settings ?? undefined,
      step,
      edits.value.avoid ?? previous,
      edits.value.replaced,
    );
    const value = edits.value;
    const plan = value.daily ?? prescribe(custom.plan, step);
    const draft = value.draft ?? { blocks: plan.blocks, selected: [] };
    const saveDraft = (draft: Draft) => edits.save({ ...value, draft });
    const quick = {
      plan,
      profile: profile.settings ?? undefined,
      launch,
      account,
      calendar,
      draft,
      saveDraft,
    };
    function add(ex: Exercise, index: number, own: boolean) {
      const base = own
        ? (value.draft?.blocks ??
          plan.blocks.map((b) => ({ ...b, exercises: [] })))
        : plan.blocks;
      if (base[index].exercises.length >= 100) return false;
      const next = append({ ...plan, blocks: base }, index, ex, step);
      if (own)
        saveDraft({
          blocks: next.blocks,
          selected: base.map((_, i) => i === index || !!draft.selected[i]),
        });
      else {
        remember(undefined);
        edits.save({ ...value, daily: next });
        setExpanded(true);
      }
      return true;
    }
    if (route === "#exercises")
      return (
        <>
          {" "}
          {edits.failed && (
            <p role="alert">Изменения не сохранены на устройстве</p>
          )}
          <Quick
            {...quick}
            library={(run) => (
              <Exercises
                run={run}
                add={add}
                open={(own) => {
                  setExpanded(true);
                  location.hash = own ? "#builder" : "#today";
                }}
              />
            )}
          />
        </>
      );
    function update(index: number, exercises: Exercise[], remove = false) {
      remember(remove ? plan : undefined);
      edits.save({
        ...value,
        daily: {
          ...plan,
          blocks: plan.blocks.map((b, i) =>
            i === index ? { ...b, exercises } : b,
          ),
        },
      });
    }
    const offline =
      status === planOffline ||
      feedbackMessage === feedbackOffline ||
      profile.message === profileOffline ||
      reminderError;
    const planWarning =
      status === "Войдите снова для синхронизации" ||
      status === "План изменён на другом устройстве";
    const all = plan.blocks.flatMap((b) => b.exercises);
    return (
      <main className={s.page}>
        <header>
          <img src={import.meta.env.BASE_URL + "icon.svg"} width="38" alt="" />
          HomeFitness
        </header>
        <ReleaseNotice owner={account?.owner ?? "guest"} />
        {!profile.settings && (
          <button
            className={s.configure}
            onClick={() =>
              setup.write({
                ...setup.draft!,
                step:
                  setup.draft!.step === "welcome"
                    ? "format"
                    : setup.draft!.step,
                skipped: false,
              })
            }
          >
            Настроить тренировки под себя <ChevronDown size={18} />
          </button>
        )}
        {offline && (
          <details className={s.connection}>
            <summary>
              <span>Нет связи</span>
              <CircleHelp size={20} aria-hidden />
            </summary>
            <p>
              Можно тренироваться по плану на устройстве. Когда связь
              восстановится, приложение повторит синхронизацию.
            </p>
            {reminderError && <p>Напоминания пока не обновились.</p>}
          </details>
        )}
        {account && (!offline || planWarning) && (
          <div role="status" className={s.note}>
            {value.daily && !planWarning
              ? "Изменения плана на этом устройстве"
              : status}
          </div>
        )}
        {feedbackMessage && feedbackMessage !== feedbackOffline && (
          <p className={s.note}>{feedbackMessage}</p>
        )}
        {profile.message && profile.message !== profileOffline && (
          <p role="status">{profile.message}</p>
        )}
        {(failed || edits.failed) && (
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
              <Clock3 size={19} />≈
              {clock(
                remaining(sequence(all, profile.settings?.rest), start(0)),
              )}{" "}
              <Layers size={19} />
              {all.length} интервалов
            </div>
            <button
              disabled={!all.length}
              onClick={() =>
                launch(
                  {
                    ...plan,
                    blocks: plan.blocks.filter((b) => b.exercises.length),
                  },
                  profile.settings?.rest,
                  profile.settings?.sound,
                )
              }
            >
              <Play size={19} />
              Начать тренировку
            </button>
            <button
              className={s.shuffle}
              disabled={busy}
              onClick={() => {
                remember(undefined);
                edits.save({
                  draft: value.draft,
                  avoid: playedToday ?? previous,
                  replaced: [
                    ...new Set(
                      plan.blocks
                        .find((b) => b.stage === "Силовой блок")
                        ?.exercises.map((e) => e.name),
                    ),
                  ],
                });
                regenerate();
              }}
            >
              <Shuffle size={19} />
              Новая тренировка
            </button>
          </section>
        )}
        <Quick
          {...quick}
          showBuilder={route === "#builder"}
          restDay={custom.restDay}
        />
        {!solo && undo && (
          <button
            className={s.undo}
            onClick={() => {
              edits.save({ ...value, daily: undo });
              remember(undefined);
            }}
          >
            Отменить удаление
          </button>
        )}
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
                Время ориентировочное. Завершай подходы на повторения кнопкой
                «Подход выполнен». Разминка идёт без пауз.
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
                          {i === 1 ? "≈ " : ""}
                          {clock(
                            value.daily
                              ? remaining(
                                  sequence(exercises, profile.settings?.rest),
                                  start(0),
                                )
                              : custom.budgets[i],
                          )}
                        </small>
                      </h3>
                      {i === 1 && !value.daily && custom && (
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
                      {i === 1 && step !== 0 && (
                        <p className={s.note}>
                          Нагрузка {step > 0 ? "+" : ""}
                          {step}
                        </p>
                      )}
                      {expanded && (
                        <ol data-order>
                          {exercises.map((ex, j) => (
                            <li data-row key={j}>
                              <ExerciseGuide
                                {...ex}
                                equipment={equipmentLabel(
                                  ex.name,
                                  profile.settings,
                                  step,
                                )}
                              />
                              <Order
                                list={exercises}
                                index={j}
                                update={(list) => update(i, list)}
                                remove={() =>
                                  update(
                                    i,
                                    exercises.filter((_, k) => k !== j),
                                    true,
                                  )
                                }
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
