import { it, expect, vi, afterEach } from "vitest";
import { googleUrl, encode, decode, sync, currentAccount } from "./cloud";
import { generate } from "../domain/workout";

const plan = generate("2026-03-01");
const user = { owner: "a".repeat(64), session: "test", expires: 300 };
afterEach(() => vi.unstubAllGlobals());
it("запрашивает только openid", () => {
  const params = new URL(
    googleUrl("client", "state", "nonce", "https://example.org/"),
  ).searchParams;
  expect(params.get("scope")).toBe("openid");
  expect(params.get("response_type")).toBe("id_token");
  expect(params.get("nonce")).toBe("nonce");
});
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
it("отклоняет чужой ответ входа до обращения к серверу", async () => {
  vi.stubGlobal("location", { hash: "#id_token=x&state=y", pathname: "/" });
  vi.stubGlobal("history", { replaceState: vi.fn() });
  vi.stubGlobal("sessionStorage", {
    getItem: () => JSON.stringify({ state: "z" }),
    removeItem: vi.fn(),
  });
  vi.stubGlobal("fetch", vi.fn());
  await expect(currentAccount()).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
});
