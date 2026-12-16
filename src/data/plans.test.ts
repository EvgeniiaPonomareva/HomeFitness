import "fake-indexeddb/auto";
import { it, expect, vi } from "vitest";
import { generate } from "../domain/workout";
import { readPlan, writePlan } from "./plans";

it("переносит гостевой план и разделяет локальные копии", async () => {
  const date = "2026-03-01";
  const guest = generate(date);
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(guest) });
  try {
    expect(await readPlan("guest", date)).toEqual(guest);
    const other = generate(date, guest);
    await writePlan("user", other);
    await writePlan("guest", guest);
    expect(await readPlan("user", date)).toEqual(other);
    expect(await readPlan("guest", date)).toEqual(guest);
    expect((await readPlan("user", "2026-03-02")).date).toBe("2026-03-02");
  } finally {
    vi.unstubAllGlobals();
  }
});
