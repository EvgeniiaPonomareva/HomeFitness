import { useEffect, useState } from "react";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { login, SyncError } from "../data/cloud";
import s from "./Account.module.css";
export default function Account({
  failed,
  back,
}: {
  failed: boolean;
  back: () => void;
}) {
  const [message, setMessage] = useState(
    failed ? "Вход отменён или ссылка устарела. Попробуйте ещё раз." : "",
  );
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    document.title = "Вход в HomeFitness";
    const reset = () => setBusy(false);
    window.addEventListener("pageshow", reset);
    return () => {
      document.title = "HomeFitness — Тренировка дня";
      window.removeEventListener("pageshow", reset);
    };
  }, []);
  async function connect() {
    setBusy(true);
    setMessage("");
    try {
      await login();
    } catch (e) {
      setMessage(
        e instanceof SyncError && e.status === 503
          ? "Вход через Google пока не настроен. Можно заниматься без входа."
          : "Нет связи с сервисом входа. Проверьте интернет и попробуйте ещё раз.",
      );
      setBusy(false);
    }
  }
  return (
    <main className={s.page}>
      <button className={s.back} onClick={back}>
        <ArrowLeft size={18} />К тренировке
      </button>
      <section className={s.card}>
        <div className={s.banner}>
          <img alt="" width="50" src={import.meta.env.BASE_URL + "icon.svg"} />
        </div>
        <div className={s.content}>
          <h1>Вход в HomeFitness</h1>
          <p>
            Открывай план дня на любом устройстве. Изменения сохраняются
            автоматически.
          </p>
          <button className={s.google} onClick={connect} disabled={busy}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.05-3.71 1.05a6.6 6.6 0 0 1-6.2-4.56H2.1v2.84A11 11 0 0 0 12 23Z"
              />
              <path
                fill="#FBBC05"
                d="M5.8 14.07a6.6 6.6 0 0 1 0-4.14V7.09H2.1a11 11 0 0 0 0 9.82Z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.07.56 4.21 1.64l3.15-3.15A10.58 10.58 0 0 0 12 1a11 11 0 0 0-9.9 6.09l3.7 2.84A6.6 6.6 0 0 1 12 5.38Z"
              />
            </svg>
            {busy ? "Подключение…" : "Войти через Google"}
          </button>
          {message && (
            <p className={s.error} role="alert">
              {message}
            </p>
          )}
          <button className={s.guest} onClick={back}>
            Продолжить без входа
          </button>
          <small>Без входа план доступен только на этом устройстве.</small>
          <footer>
            <ShieldCheck size={20} />
            Запрашиваем только идентификатор Google. Имя, фото и почта не нужны.
          </footer>
        </div>
      </section>
    </main>
  );
}
