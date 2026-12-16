import {
  catalog,
  stages,
  validPlan,
  type DailyWorkout,
} from "../domain/workout";
const endpoint =
  "https://wpecxkedwjhwfnzvyayi.supabase.co/functions/v1/google-plan";
const loginKey = "hf-google-login";
const sessionKey = "hf-plan-session";
export type Account = { owner: string; session: string; expires: number };
export class SyncError extends Error {
  constructor(public status: number) {
    super("Plan service unavailable");
  }
}
async function post(body: object) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw new SyncError(response.status);
  return response.json();
}
export function googleUrl(
  client: string,
  state: string,
  nonce: string,
  redirect: string,
) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: client,
    response_type: "id_token",
    scope: "openid",
    state,
    nonce,
    redirect_uri: redirect,
    prompt: "select_account",
  }).toString();
  return url.href;
}
export async function login() {
  const { client } = await post({ action: "config" });
  const state = crypto.randomUUID(),
    nonce = crypto.randomUUID();
  sessionStorage.setItem(
    loginKey,
    JSON.stringify({ state, nonce, time: Date.now() }),
  );
  location.assign(
    googleUrl(client, state, nonce, location.origin + import.meta.env.BASE_URL),
  );
}
export function logout() {
  sessionStorage.removeItem(sessionKey);
}
export async function currentAccount(): Promise<Account | null> {
  const fragment = new URLSearchParams(location.hash.slice(1));
  if (
    fragment.has("id_token") ||
    fragment.has("error") ||
    fragment.has("access_token")
  ) {
    history.replaceState(null, "", location.pathname);
    const pending = JSON.parse(sessionStorage.getItem(loginKey) ?? "null");
    sessionStorage.removeItem(loginKey);
    if (
      !pending ||
      !fragment.get("id_token") ||
      pending.state !== fragment.get("state") ||
      Date.now() - pending.time > 600000
    )
      throw Error();
    const account = await post({
      action: "login",
      token: fragment.get("id_token"),
      nonce: pending.nonce,
    });
    sessionStorage.setItem(sessionKey, JSON.stringify(account));
  }
  const cached = JSON.parse(sessionStorage.getItem(sessionKey) ?? "null");
  if (
    cached?.expires > Date.now() / 1000 &&
    /^[a-f0-9]{64}$/.test(cached.owner)
  )
    return cached;
  logout();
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
