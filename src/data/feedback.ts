import { useEffect, useState } from "react";
import type { Rating, Ratings } from "../domain/progress";
import { connect } from "./plans";
import { post, type Account } from "./cloud";

// A single transaction also protects against duplicate submissions from two tabs.
async function merge(
  owner: string,
  incoming: Ratings,
  remote = false,
): Promise<Ratings> {
  const db = await connect();
  try {
    const tx = db.transaction("plans", "readwrite");
    const key = "ratings:" + owner;
    const local: Ratings = (await tx.store.get(key)) ?? {};
    const result = remote
      ? { ...local, ...incoming }
      : { ...incoming, ...local };
    await tx.store.put(result, key);
    await tx.done;
    return result;
  } finally {
    db.close();
  }
}
export const feedbackOffline =
  "Оценки на этом устройстве синхронизируются при подключении.";
export function useFeedback(account: Account | null) {
  const owner = account?.owner ?? "guest";
  const [ratings, set] = useState<Ratings>();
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
          action: "feedback",
          session: account.session,
          day,
          rating: day ? local[day] : undefined,
        });
      try {
        let { ratings: remote } = await send();
        for (const day of Object.keys(local)) {
          if (!active) return;
          if (!(day in remote)) remote = (await send(day)).ratings;
        }
        if (!active) return;
        const result = await merge(owner, remote, true);
        if (active) {
          set(result);
          warn("");
        }
      } catch {
        if (active) {
          warn(feedbackOffline);
        }
      }
    }
    void sync().catch(() => {
      if (active) {
        set({});
        warn("Не удалось открыть оценки на устройстве.");
      }
    });
    window.addEventListener("online", refresh);
    return () => {
      active = false;
      window.removeEventListener("online", refresh);
    };
  }, [account, owner, attempt]);
  async function save(day: string, rating: Rating) {
    const result = await merge(owner, { [day]: rating });
    set(result);
    if (account) retry((x) => x + 1);
  }
  return { ratings, message, save };
}
