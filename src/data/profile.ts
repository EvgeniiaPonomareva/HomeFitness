import { useEffect, useState } from "react";
import { validProfile, type Profile } from "../domain/profile";
import { connect } from "./plans";
import { post, SyncError, type Account } from "./cloud";
export const profileOffline =
  "Нет связи с профилем. Используются настройки устройства.";
export type RecordData = {
  settings?: Profile;
  revision?: string;
  dirty?: boolean;
};
export async function localProfile(
  owner: string,
  value?: RecordData,
): Promise<RecordData> {
  const db = await connect();
  try {
    const key = "profile:" + owner;
    if (value) {
      await db.put("plans", value, key);
      return value;
    }
    const record = await db.get("plans", key);
    return validProfile(record?.settings) ? record : {};
  } finally {
    db.close();
  }
}
export async function syncProfile(
  account: Account,
  record: RecordData,
): Promise<RecordData> {
  const { session } = account;
  if (record.dirty) {
    const { revision } = await post({
      action: "saveProfile",
      session,
      settings: record.settings,
      revision: record.revision,
    });
    return { revision, settings: record.settings };
  }
  // Only a missing local profile can block onboarding. Keep writes on the normal timeout.
  const remote = await post(
    { action: "getProfile", session },
    record.settings ? undefined : 3000,
  );
  return validProfile(remote.settings) ? remote : record;
}
export function useProfile(account: Account | null) {
  const owner = account?.owner ?? "guest";
  const [record, setRecord] = useState<RecordData>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = () => retry((x) => x + 1);
    async function load() {
      const local = await localProfile(owner).catch(() => ({}) as RecordData);
      if (!active) return;
      setRecord(local);
      if (!account) return;
      setBusy(true);
      try {
        const synced = await syncProfile(account, local);
        if (!active) return;
        setRecord(synced);
        await localProfile(owner, synced);
        setMessage("");
      } catch (e) {
        if (active)
          setMessage(
            e instanceof SyncError && e.status === 409
              ? "Профиль изменён на другом устройстве. Загрузите актуальную версию."
              : profileOffline,
          );
      } finally {
        if (active) setBusy(false);
      }
    }
    void load();
    window.addEventListener("online", refresh);
    return () => {
      active = false;
      window.removeEventListener("online", refresh);
    };
  }, [account, owner, attempt]);
  async function save(settings: Profile) {
    const next = { settings, revision: record?.revision, dirty: !!account };
    await localProfile(owner, next);
    setRecord(next);
    if (account) retry((x) => x + 1);
  }
  async function reload() {
    if (!account) return;
    const remote = await syncProfile(account, {});
    await localProfile(owner, remote);
    setRecord(remote);
    setMessage("");
  }
  return {
    settings: record?.settings,
    ready: !!record,
    save,
    message,
    busy,
    reload,
  };
}
