import { useEffect, useState } from "react";
import type { Edits } from "../domain/edit";
import { connect } from "./plans";

// Separate from the server's fixed-format daily draw.
export function useEdits(owner: string, date: string) {
  const key = "edits:" + owner;
  const [value, set] = useState<Edits>();
  const [failed, warn] = useState(false);
  useEffect(() => {
    let active = true;
    void connect()
      .then(async (db) => {
        try {
          const saved = await db.get("plans", key);
          if (active) set(saved?.date === date ? saved.value : {});
        } finally {
          db.close();
        }
      })
      .catch(() => {
        if (active) {
          warn(true);
          set({});
        }
      });
    return () => {
      active = false;
    };
  }, [date, key]);
  function save(next: Edits) {
    set(next);
    void connect()
      .then(async (db) => {
        try {
          await db.put("plans", { date, value: next }, key);
        } finally {
          db.close();
        }
      })
      .catch(() => warn(true));
  }
  return { value, save, failed };
}
