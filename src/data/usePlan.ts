import { previousStrength } from "./strength";
import { useEffect, useState } from "react";
import { generate } from "../domain/workout";
import { sync, type Account, SyncError } from "./cloud";
import { cache, snapshot, writePlan, type Snapshot } from "./plans";

export const planOffline = "План на устройстве · нет связи";
export function usePlan(account: Account | null, date: string) {
  const owner = account?.owner ?? "guest";
  const [playedToday, setPlayedToday] = useState<string[]>();
  const [previous, setPrevious] = useState<string[]>([]);
  const [value, setValue] = useState<Snapshot>();
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("Синхронизация…");
  const [busy, setBusy] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = () => retry((i) => i + 1);
    async function run() {
      if (!value) {
        const [saved, names] = await Promise.all([
          snapshot(owner, date),
          previousStrength(owner, date).catch(() => ({
            previous: [],
            today: undefined,
          })),
        ]);
        if (active) {
          setBusy(!!account);
          setPrevious(names.previous);
          setPlayedToday(names.today);
          setValue(saved);
        }
        return;
      }
      if (!account) {
        const ok = await writePlan(owner, value.plan);
        if (active) setFailed(!ok);
        return;
      }
      setBusy(true);
      setStatus("Синхронизация…");
      try {
        if (value.dirty)
          await cache(owner, value).catch(() => {
            if (active) setFailed(true);
          });
        if (!active) return;
        const result = await sync(
          account,
          value.plan,
          value.dirty ? (value.revision ?? null) : undefined,
        );
        if (!active) return;
        const saved = {
          plan: result.plan,
          revision: result.revision,
          dirty: false,
        };
        await cache(owner, saved).catch(() => {
          if (active) setFailed(true);
        });
        if (active) {
          setValue(saved);
          setStatus(
            result.conflict
              ? "Загружен более свежий план"
              : "План синхронизирован",
          );
        }
      } catch (e) {
        if (!active) return;
        setStatus(
          e instanceof SyncError && e.status === 401
            ? "Войдите снова для синхронизации"
            : e instanceof SyncError && e.status === 409
              ? "План изменён на другом устройстве"
              : planOffline,
        );
        await cache(owner, value).catch(() => {
          if (active) setFailed(true);
        });
      } finally {
        if (active) setBusy(false);
      }
    }

    void run();
    window.addEventListener("online", refresh);
    return () => {
      active = false;
      window.removeEventListener("online", refresh);
    };
  }, [account, owner, date, attempt, !!value]);
  return {
    plan: value?.plan,
    previous,
    playedToday,
    failed,
    status,
    busy,
    regenerate: () => {
      if (value) {
        setValue({ ...value, dirty: true, plan: generate(date, value.plan) });
        retry((i) => i + 1);
      }
    },
  };
}
