import { useEffect, useRef, useState } from "react";
import { fresh, path, type Setup } from "../domain/setup";
import { connect } from "./plans";

export function useSetup(owner: string) {
  const key = "setup:v1:" + owner;
  const [draft, set] = useState<Setup>();
  const [failed, warn] = useState(false);
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    let active = true;
    void connect()
      .then(async (db) => {
        try {
          const saved: Setup | undefined = await db.get("plans", key);
          if (active)
            set(saved && path(saved.solo).includes(saved.step) ? saved : fresh);
        } finally {
          db.close();
        }
      })
      .catch(() => {
        if (active) {
          set(fresh);
          warn(true);
        }
      });
    return () => {
      active = false;
    };
  }, [key]);
  function write(next?: Setup) {
    set(next ?? fresh);
    queue.current = queue.current
      .then(async () => {
        const db = await connect();
        try {
          if (next) await db.put("plans", next, key);
          else await db.delete("plans", key);
        } finally {
          db.close();
        }
      })
      .catch(() => warn(true));
  }
  return { draft, write, failed };
}
