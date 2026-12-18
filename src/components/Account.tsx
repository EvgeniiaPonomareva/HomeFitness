import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import {
  authenticate,
  SyncError,
  type Account as Session,
  type Mode,
} from "../data/cloud";
import s from "./Account.module.css";
const titles = {
  login: "Вход в HomeFitness",
  register: "Создать аккаунт",
  recover: "Восстановить доступ",
};
const actions = {
  login: "Войти",
  register: "Зарегистрироваться",
  recover: "Изменить пароль",
};
export default function Account({
  register,
  failed,
  back,
  signedIn,
}: {
  register?: boolean;
  failed: boolean;
  back: () => void;
  signedIn: (session: Session, registered?: boolean) => void;
}) {
  const [mode, setMode] = useState<Mode>(register ? "register" : "login");
  const [message, setMessage] = useState(
    failed ? "Войдите заново, чтобы продолжить." : "",
  );
  const [busy, setBusy] = useState(false);
  const [visible, show] = useState(false);
  const [result, setResult] = useState<{
    account: Session;
    recovery?: string;
  }>();
  const [login, setLogin] = useState("");
  useEffect(() => {
    document.title = titles[mode];
    return () => {
      document.title = "HomeFitness — Тренировка дня";
    };
  }, [mode]);
  function switchTo(next: Mode) {
    setMode(next);
    show(false);
    setMessage("");
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password"));
    if (!/^[-_a-zA-Z0-9а-яА-ЯёЁ]{3,32}$/u.test(login.trim()))
      return setMessage(
        "Логин должен содержать от 3 до 32 символов. Используйте буквы, цифры, дефис или подчёркивание.",
      );
    if (mode !== "login" && password !== data.get("confirm"))
      return setMessage("Пароли не совпадают.");
    setBusy(true);
    setMessage("");
    try {
      const response = await authenticate(
        mode,
        login,
        password,
        data.get("code")?.toString(),
      );
      if (response.recovery) setResult(response);
      else signedIn(response.account);
    } catch (error) {
      const status = error instanceof SyncError ? error.status : 0;
      setMessage(
        status === 409
          ? "Этот логин уже занят. Выберите другой."
          : status === 429
            ? "Слишком много попыток. Попробуйте через 10 минут."
            : status === 401
              ? mode === "recover"
                ? "Проверьте логин и код восстановления."
                : "Неверный логин или пароль."
              : "Не удалось подключиться. Попробуйте ещё раз.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className={s.page}>
      {!result && (
        <button className={s.back} disabled={busy} onClick={back}>
          <ArrowLeft size={18} />К тренировке
        </button>
      )}
      <section className={s.card}>
        <div className={s.banner}>
          <img alt="" width="50" src={import.meta.env.BASE_URL + "icon.svg"} />
        </div>
        <div className={s.content}>
          {result ? (
            <>
              <h1>Код восстановления</h1>
              <p>
                Сохрани этот одноразовый код в менеджере паролей. Он понадобится
                вместе с логином, если забудешь пароль. Повторно код не
                показывается.
              </p>
              <code>{result.recovery}</code>
              <button
                className={s.primary}
                onClick={() => signedIn(result.account, mode === "register")}
              >
                Код сохранён, продолжить
              </button>
            </>
          ) : (
            <>
              <h1>{titles[mode]}</h1>
              <form key={mode} onSubmit={submit}>
                <label>
                  Логин
                  <input
                    autoCapitalize="none"
                    spellCheck={false}
                    autoComplete="username"
                    name="login"
                    value={login}
                    onChange={(e) => setLogin(e.target.value)}
                    required
                    minLength={3}
                    aria-describedby={
                      mode === "register" ? "login-help" : undefined
                    }
                    maxLength={32}
                    placeholder={
                      mode === "register"
                        ? "А–Я, A–Z, 0–9, - и _"
                        : "Введи логин"
                    }
                  />
                </label>
                {mode === "register" && (
                  <small id="login-help" className={s.help}>
                    От 3 до 32 символов. Русские и английские буквы, цифры,
                    дефис и подчёркивание.
                  </small>
                )}
                {mode === "recover" && (
                  <label>
                    Одноразовый код
                    <input
                      name="code"
                      required
                      autoComplete="off"
                      autoCapitalize="none"
                    />
                  </label>
                )}
                <label htmlFor="password">
                  {mode === "recover" ? "Новый пароль" : "Пароль"}
                </label>
                <div className={s.field}>
                  <input
                    id="password"
                    name="password"
                    type={visible ? "text" : "password"}
                    required
                    aria-describedby={
                      mode !== "login" ? "password-help" : undefined
                    }
                    minLength={12}
                    maxLength={128}
                    placeholder={
                      mode === "login" ? "Введи пароль" : "12–128 символов"
                    }
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                  />
                  <button
                    type="button"
                    aria-label={visible ? "Скрыть пароль" : "Показать пароль"}
                    onClick={() => show(!visible)}
                  >
                    {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
                {mode !== "login" && (
                  <small id="password-help" className={s.help}>
                    Подойдут любые символы, включая пробелы, цифры и знаки
                    препинания.
                  </small>
                )}
                {mode !== "login" && (
                  <label>
                    Повтори пароль
                    <input
                      name="confirm"
                      required
                      type={visible ? "text" : "password"}
                      autoComplete="new-password"
                    />
                  </label>
                )}
                {mode === "login" && (
                  <button
                    type="button"
                    disabled={busy}
                    className={s.forgot}
                    onClick={() => switchTo("recover")}
                  >
                    Забыли пароль?
                  </button>
                )}
                {message && (
                  <p className={s.error} role="alert">
                    {message}
                  </p>
                )}
                <button className={s.primary} disabled={busy}>
                  {busy ? "Подождите…" : actions[mode]}
                </button>
              </form>
              <button
                disabled={busy}
                className={s.guest}
                onClick={() =>
                  switchTo(mode === "login" ? "register" : "login")
                }
              >
                {mode === "login" ? "Создать аккаунт" : "Вернуться ко входу"}
              </button>
              <button disabled={busy} className={s.skip} onClick={back}>
                Продолжить без входа
              </button>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
