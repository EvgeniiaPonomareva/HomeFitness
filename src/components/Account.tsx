import { useState } from "react";
import { cloud, upload, download } from "../data/cloud";
import type { DailyWorkout } from "../domain/workout";
import s from "./Account.module.css";
export default function Account({
  owner,
  plan,
  replace,
}: {
  owner: string;
  plan: DailyWorkout;
  replace: (plan: DailyWorkout) => void;
}) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (!cloud) return null;
  const auth = cloud.auth;
  async function run(action: () => Promise<string>) {
    setBusy(true);
    setMessage("");
    try {
      setMessage(await action());
    } catch {
      setMessage(
        "Не удалось выполнить действие. Проверьте подключение и повторите.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className={s.account}>
      <summary>
        {owner === "guest" ? "Войти для сохранения в облаке" : "План в облаке"}
      </summary>
      <fieldset disabled={busy}>
        {owner === "guest" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                const { error } = await auth.signInWithOtp({
                  email,
                  options: {
                    emailRedirectTo: location.origin + import.meta.env.BASE_URL,
                  },
                });
                if (error) throw error;
                return "Откройте ссылку из письма в этом браузере.";
              });
            }}
          >
            <p>
              Гостевой план останется на устройстве. У каждого аккаунта свой
              план.
            </p>
            <input
              aria-label="Электронная почта"
              placeholder="Электронная почта"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button>Получить ссылку для входа</button>
          </form>
        ) : (
          <>
            <p>
              Копирование вручную. При сохранении заменяется облачный план на
              сегодня.
            </p>
            <button
              onClick={() =>
                run(async () => {
                  await upload(owner, plan);
                  return "План сохранён в облаке.";
                })
              }
            >
              Сохранить в облаке
            </button>
            <button
              onClick={() =>
                run(async () => {
                  const saved = await download(owner, plan.date);
                  if (!saved) return "На сегодня нет сохранённого плана.";
                  if (!confirm("Заменить текущий план облачной копией?"))
                    return "";
                  replace(saved);
                  return "План загружен.";
                })
              }
            >
              Загрузить из облака
            </button>
            <button
              onClick={() =>
                run(async () => {
                  const { error } = await auth.signOut({ scope: "local" });
                  if (error) throw error;
                  return "";
                })
              }
            >
              Выйти
            </button>
          </>
        )}
      </fieldset>
      <div role="status">{message}</div>
    </details>
  );
}
