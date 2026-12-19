import {
  catalog,
  stages,
  validPlan,
  type DailyWorkout,
} from "../domain/workout";
const endpoint =
  "https://wpecxkedwjhwfnzvyayi.supabase.co/functions/v1/fitness-account";

const sessionKey = "hf-plan-session";
export type Account = { owner: string; session: string; expires: number };
export class SyncError extends Error {
  constructor(public status: number) {
    super("Plan service unavailable");
  }
}
export async function post(body: object, timeout = 25000) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw new SyncError(response.status);
  return response.json();
}
export type Mode = "login" | "register" | "recover";
export async function authenticate(
  action: Mode,
  login: string,
  password: string,
  code?: string,
) {
  const { owner, session, expires, recovery } = await post({
    action,
    login: login.trim(),
    password,
    code: code?.trim(),
  });
  const account: Account = { owner, session, expires };
  return { account, recovery: recovery as string | undefined };
}
export function remember(account: Account) {
  try {
    localStorage.setItem(sessionKey, JSON.stringify(account));
    sessionStorage.removeItem(sessionKey);
  } catch {
    try {
      sessionStorage.setItem(sessionKey, JSON.stringify(account));
    } catch {
      /* In-memory only */
    }
  }
}
export function logout(account: Account) {
  try {
    localStorage.removeItem(sessionKey);
  } catch {
    /* unavailable */
  }
  try {
    sessionStorage.removeItem(sessionKey);
  } catch {
    /* No browser storage. */
  }
  void post({ action: "logout", session: account.session }).catch(() => {});
}
export async function currentAccount(): Promise<Account | null> {
  for (const key of ["localStorage", "sessionStorage"] as const) {
    try {
      const storage = globalThis[key];
      const cached = JSON.parse(storage.getItem(sessionKey) ?? "null");
      if (
        Number.isFinite(cached?.expires) &&
        cached.expires > Date.now() / 1000 &&
        /^[a-f0-9]{64}$/.test(cached.owner) &&
        /^[a-f0-9]{64}$/.test(cached.session)
      ) {
        if (key === "sessionStorage") remember(cached);
        return cached;
      }
      storage.removeItem(sessionKey);
    } catch {
      /* Blocked storage or malformed session. */
    }
  }
  return null;
}
// The deployed catalog uses fixed numeric IDs 0–19. Keep its order stable.
export function encode(plan: DailyWorkout) {
  return plan.blocks.flatMap((b) =>
    b.exercises.map((ex) => catalog.findIndex((c) => c.name === ex.name)),
  );
}
export function decode(date: string, moves: number[]): DailyWorkout {
  if (moves.length !== 16 || new Set(moves).size !== 16) throw Error();
  const plan = {
    date,
    blocks: stages.map((stage, i) => ({
      stage,
      exercises: moves.slice(i * 4, i * 4 + 4).map((n) => catalog[n]),
    })),
  };
  if (!validPlan(plan, date)) throw Error();
  return plan;
}
export async function sync(
  account: Account,
  local: DailyWorkout,
  pending?: string | null,
) {
  const { session } = account,
    day = local.date;
  const remote = await post({ session, day, action: "read" });
  if (remote.day > day) throw new SyncError(409);
  if (
    remote.day === day &&
    (pending === undefined || pending !== remote.revision)
  ) {
    return {
      plan: decode(day, remote.moves),
      revision: remote.revision as string,
      conflict: pending !== undefined,
    };
  }
  const result = await post({
    session,
    day,
    action: "write",
    revision: remote.revision,
    moves: encode(local),
  });
  return { plan: local, revision: result.revision as string, conflict: false };
}
