import { connect } from "./plans";
import { localDate } from "../domain/calendar";
import { progressNote, type Motivation } from "../domain/motivation";
import type { Rewards } from "../domain/rewards";
import { post, type Account } from "./cloud";
const storage = "HomeFitness.reminders";
export type Options = {
  since?: string;
  motivation?: Motivation;
  owner: string;
  times: string[];
  device: string;
  endpoint: string;
};
export function readOptions(): Options | null {
  try {
    return JSON.parse(localStorage.getItem(storage) ?? "null");
  } catch {
    return null;
  }
}
function deviceId() {
  const key = "HomeFitness.pushDevice";
  const device =
    localStorage.getItem(key) ??
    Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  localStorage.setItem(key, device);
  return device;
}
export function supported() {
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}
export async function register(
  options: Options,
  account: Account | null,
  days: string[],
  game: Rewards,
  completed?: string,
) {
  if (options.owner !== (account?.owner ?? "guest")) return;
  const { times, endpoint, device } = options;
  const notes = progressNote(game);
  const today = localDate(new Date());
  await post({
    action: "reminder",
    returning: options.motivation?.returning,
    progress: options.motivation?.progress,
    pending: !!notes.level || (!!notes.weekly && notes.weekly.until > today),
    activity: game.lastActivity ?? options.since,
    session: account?.session,
    endpoint,
    device,
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    times,
    days,
    completed,
  });
}
export async function enable(
  account: Account | null,
  days: string[],
  times: string[],
  motivation: Motivation,
  game: Rewards,
  completed?: string,
) {
  if ((await Notification.requestPermission()) !== "granted") throw Error();
  const { key } = await post({ action: "pushKey" });
  const reg = await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  const subscription =
    existing ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: key,
    }));
  const options = {
    motivation,
    since: localDate(new Date()),
    owner: account?.owner ?? "guest",
    times,
    endpoint: subscription.endpoint,
    device: deviceId(),
  };
  try {
    await register(options, account, days, game, completed);
    localStorage.setItem(storage, JSON.stringify(options));
    return options;
  } catch (e) {
    if (!existing) await subscription.unsubscribe();
    throw e;
  }
}
export async function disable(options: Options) {
  await post({
    action: "reminder",
    endpoint: options.endpoint,
    device: options.device,
    disable: true,
  });
  localStorage.removeItem(storage);
  const db = await connect();
  try {
    await db.delete("plans", "push-motivation");
  } finally {
    db.close();
  }
  if (supported()) {
    const sub = await (
      await navigator.serviceWorker.ready
    ).pushManager.getSubscription();
    if (sub?.endpoint === options.endpoint) await sub.unsubscribe();
  }
}

export async function updateMotivation(
  owner: string,
  game: Rewards,
  options = readOptions(),
) {
  if (
    !options ||
    options.owner !== owner ||
    document.visibilityState !== "visible"
  )
    return;
  const db = await connect();
  try {
    const tx = db.transaction("plans", "readwrite");
    const old = await tx.store.get("push-motivation");
    if (!options.motivation?.progress && !options.motivation?.returning) {
      await tx.store.delete("push-motivation");
    } else {
      await tx.store.put(
        {
          ...(old?.owner === owner ? old : {}),
          owner,
          activity: game.lastActivity ?? options.since,
          returning: options.motivation.returning,
          notes: options.motivation.progress ? progressNote(game) : {},
        },
        "push-motivation",
      );
    }
    await tx.done;
  } finally {
    db.close();
  }
}
