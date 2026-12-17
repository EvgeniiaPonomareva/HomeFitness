import { it, expect, vi, afterEach } from "vitest";
import {
  authenticate,
  logout,
  remember,
  encode,
  decode,
  sync,
  currentAccount,
} from "./cloud";
import { generate } from "../domain/workout";

const plan = generate("2026-03-01");
const user = { owner: "a".repeat(64), session: "test", expires: 300 };
afterEach(() => vi.unstubAllGlobals());
it("сохраняет только номера упражнений", () => {
  expect(decode(plan.date, encode(plan))).toEqual(plan);
  expect(() => decode(plan.date, Array(16).fill(1))).toThrow();
});
it("не заменяет новый план устаревшим", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      Response.json({ day: plan.date, revision: "new", moves: encode(plan) }),
    );
  vi.stubGlobal("fetch", fetch);
  const result = await sync(user, generate(plan.date, plan), "old");
  expect(result.conflict).toBe(true);
  expect(result.plan).toEqual(plan);
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("не сохраняет пароль и одноразовый код в сессии", async () => {
  const setItem = vi.fn();
  vi.stubGlobal("localStorage", { setItem });
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ ...user, recovery: "one-time" })),
  );
  const result = await authenticate("register", "test_user", "test password");
  remember(result.account);
  expect(setItem).toHaveBeenCalledWith("hf-plan-session", JSON.stringify(user));
  expect(result.recovery).toBe("one-time");
});
it("не восстанавливает просроченную сессию", async () => {
  vi.stubGlobal("localStorage", {
    getItem: () => JSON.stringify(user),
    removeItem: vi.fn(),
  });
  expect(await currentAccount()).toBeNull();
});
it("keeps the session across tab restarts and clears it on logout", async () => {
  const account = {
    ...user,
    session: "b".repeat(64),
    expires: Date.now() / 1000 + 3600,
  };
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    setItem: (k: string, v: string) => store.set(k, v),
    getItem: (k: string) => store.get(k),
    removeItem: (k: string) => store.delete(k),
  });
  vi.stubGlobal("sessionStorage", { removeItem: vi.fn() });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({})));
  remember(account);
  vi.stubGlobal("sessionStorage", { getItem: () => null, removeItem: vi.fn() });
  expect(await currentAccount()).toEqual(account);
  logout(account);
  expect(await currentAccount()).toBeNull();
});
