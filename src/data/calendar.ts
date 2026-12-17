import { useHamster } from "./hamster";
import { useCallback, useEffect, useState } from "react";
import { better, type Results, type Result } from "../domain/calendar";
import { connect } from "./plans";
import { post, type Account } from "./cloud";

async function merge(owner: string, incoming: Results) {
  const db = await connect();
  try {
    const tx = db.transaction("plans", "readwrite");
    const key = "calendar:" + owner;
    const local: Results = (await tx.store.get(key)) ?? {};
    for (const [date, value] of Object.entries(incoming)) {
      if (better(value, local[date])) local[date] = value;
    }
    await tx.store.put(local, key);
    await tx.done;
    return local;
  } finally {
    db.close();
  }
}
export function useCalendar(account: Account | null) {
  const owner = account?.owner ?? "guest";
  const pet = useHamster(owner);
  const updatePet = pet.update;
  const [results, set] = useState<Results>({});
  const [message, warn] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    function refresh() {
      retry((x) => x + 1);
    }
    async function sync() {
      const local = await merge(owner, {});
      if (!active) return;
      set(local);
      if (!account) return;
      const send = (day?: string) =>
        post({
          action: "calendar",
          session: account.session,
          day,
          ...(day ? local[day] : {}),
        });
      try {
        let { results: remote } = await send();
        for (const day of Object.keys(local)) {
          if (!active) return;
          if (better(local[day], remote[day]))
            remote = (await send(day)).results;
        }
        const merged = await merge(owner, remote);
        if (active) {
          set(merged);
          warn("");
        }
      } catch {
        if (active)
          warn("Календарь на устройстве. Синхронизация при подключении.");
      }
    }
    void sync().catch(() => {
      if (active) warn("Не удалось открыть календарь на устройстве.");
    });
    window.addEventListener("online", refresh);
    return () => {
      active = false;
      window.removeEventListener("online", refresh);
    };
  }, [account, owner, attempt]);
  const save = useCallback(
    async (day: string, result: Result, names: string[]) => {
      if (result.done > 0) void updatePet(day, { names });
      try {
        const updated = await merge(owner, { [day]: result });
        set(updated);
        if (account) retry((x) => x + 1);
      } catch {
        warn("Не удалось сохранить результат тренировки.");
      }
    },
    [account, owner, updatePet],
  );
  return { results, save, message, pet };
}
