import { post, type Account } from "./cloud";
const storage = "HomeFitness.reminders";
export type Options = {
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
  completed?: string,
) {
  if (options.owner !== (account?.owner ?? "guest")) return;
  const { times, endpoint, device } = options;
  await post({
    action: "reminder",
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
    owner: account?.owner ?? "guest",
    times,
    endpoint: subscription.endpoint,
    device: deviceId(),
  };
  try {
    await register(options, account, days, completed);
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
  if (supported()) {
    const sub = await (
      await navigator.serviceWorker.ready
    ).pushManager.getSubscription();
    if (sub?.endpoint === options.endpoint) await sub.unsubscribe();
  }
}
