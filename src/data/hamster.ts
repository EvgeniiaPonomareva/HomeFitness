import { useCallback, useState } from "react";
import { connect } from "./plans";
import { trained, type Journal } from "../domain/hamster";

export function useHamster(owner: string) {
  const [journal, set] = useState<Journal>({});
  const [failed, warn] = useState(false);
  const update = useCallback(
    async (day: string, input: { schedule?: string[]; names?: string[] }) => {
      try {
        const db = await connect();
        try {
          const key = "hamster:" + owner;
          const tx = db.transaction("plans", "readwrite");
          const data: Journal = (await tx.store.get(key)) ?? {};
          const entry = (data[day] ??= {});
          if (input.schedule) entry.schedule = input.schedule;
          if (input.names)
            entry.trained = [
              ...new Set([...(entry.trained ?? []), ...trained(input.names)]),
            ];
          await tx.store.put(data, key);
          await tx.done;
          set(data);
        } finally {
          db.close();
        }
      } catch {
        warn(true);
      }
    },
    [owner],
  );
  return { journal, failed, update };
}
