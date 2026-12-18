import { useEffect, useState } from "react";
import { ChevronDown, Sparkles, X } from "lucide-react";
import { connect } from "../data/plans";
import s from "./ReleaseNotice.module.css";

// Preview dismissals must not hide the announcement when the release reaches main.
const release = import.meta.env.BASE_URL + "training-31";
const dismissed = new Set<string>();

async function receipt(key: string, save = false) {
  const db = await connect();
  try {
    if (save) await db.put("plans", release, key);
    return save || (await db.get("plans", key)) === release;
  } finally {
    db.close();
  }
}

export function ReleaseNotice({ owner }: { owner: string }) {
  const key = "release:" + import.meta.env.BASE_URL + owner;
  const [visible, show] = useState(false);
  useEffect(() => {
    let active = true;
    void receipt(key)
      .catch(() => false)
      .then((seen) => {
        if (active) show(!seen && !dismissed.has(key));
      });
    return () => {
      active = false;
    };
  }, [key]);

  if (!visible) return null;
  function close() {
    show(false);
    dismissed.add(key);
    void receipt(key, true).catch(() => {
      // The in-memory receipt still works when storage is unavailable.
    });
  }
  return (
    <aside className={s.card} aria-label="Обновление HomeFitness">
      <details>
        <summary>
          <Sparkles size={20} aria-hidden />
          <span>Что нового в HomeFitness</span>
          <ChevronDown size={18} aria-hidden />
        </summary>
        <div className={s.notes}>
          <p>
            <strong>Разминка.</strong> Пять вариантов по 5 минут. Последние 2
            минуты готовят мышцы к силовому блоку.
          </p>
          <p>
            <strong>Силовой блок.</strong> Если есть замена, в следующей
            тренировке будут другие упражнения. Для движений с чередованием
            сторон видно, сколько раз сделать на каждую сторону.
          </p>
          <p>
            <strong>Заминка.</strong> Растяжка подобрана под нагрузку. Между
            упражнениями 5 секунд, в конце — спокойное дыхание.
          </p>
          <p>
            <strong>Профиль.</strong> Можно заново пройти опрос и сохранить
            историю тренировок.
          </p>
          <button type="button" onClick={close}>
            Понятно
          </button>
        </div>
      </details>
      <button
        type="button"
        className={s.close}
        onClick={close}
        aria-label="Закрыть новость об обновлении"
      >
        <X size={20} />
      </button>
    </aside>
  );
}
