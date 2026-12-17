import { useEffect, useState } from "react";
import { latest, type Programs, type Program } from "../domain/solo";
import { connect } from "./plans";
import { post, type Account } from "./cloud";

async function merge(key: string, incoming: Programs) {
  const db = await connect();
  try {
    const tx = db.transaction("plans", "readwrite");
    const result = latest((await tx.store.get(key)) ?? {}, incoming);
    await tx.store.put(result, key);
    await tx.done;
    return result;
  } finally {
    db.close();
  }
}

export function usePrograms(account: Account | null) {
  const key = "programs:" + (account?.owner ?? "guest");
  const [programs, set] = useState<Programs>();
  const [message, warn] = useState("");
  const [revision, retry] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = () => retry((x) => x + 1);
    async function sync() {
      let local = await merge(key, {});
      if (!active) return;
      if (!account || !navigator.onLine) {
        set(local);
        return;
      }
      const send = async (exercise?: number): Promise<Programs> =>
        (
          await post({
            action: "programs",
            session: account.session,
            exercise,
            program: exercise === undefined ? undefined : local[exercise],
          })
        ).programs;
      try {
        let remote = await send();
        for (const id of Object.keys(local)) {
          if (!active) return;
          if (local[+id].version > (remote[+id]?.version ?? 0))
            remote = await send(+id);
        }
        if (!active) return;
        local = await merge(key, remote);
        if (active) {
          set(local);
          warn("");
        }
      } catch {
        if (active) set(local);
        if (active)
          warn(
            "Прогресс на устройстве. Повторим синхронизацию при подключении.",
          );
      }
    }
    void sync().catch(() => {
      if (active) warn("Не удалось открыть сохранённые подходы.");
    });
    window.addEventListener("online", refresh);
    return () => {
      active = false;
      window.removeEventListener("online", refresh);
    };
  }, [account, key, revision]);
  async function save(id: number, p: Program) {
    set(await merge(key, { [id]: p }));
    if (account) retry((x) => x + 1);
  }
  return { programs, save, message };
}
