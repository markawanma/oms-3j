import { describe, expect, it } from "vitest";
import { fetchAllRows, MAX_UNBOUNDED_ROWS } from "./query-limits";

/** Fake PostgREST: `total` rows, server clamps every range to `cap`. */
function server(total: number, cap = 1000) {
  const calls: [number, number][] = [];
  const page = async (from: number, to: number) => {
    calls.push([from, to]);
    const end = Math.min(total, to + 1, from + cap);
    return { data: Array.from({ length: Math.max(0, end - from) }, (_, i) => from + i), error: null, count: total };
  };
  return { calls, page };
}

describe("fetchAllRows", () => {
  it.each([0, 1, 999, 1000, 1001, 5764, 12232])("returns all %i rows once, in order", async (total) => {
    const r = await fetchAllRows(server(total).page);
    expect(r.rows).toEqual(Array.from({ length: total }, (_, i) => i));
    expect(r.truncated).toBe(false);
  });

  it("asks only for the pages that exist", async () => {
    const s = server(2500);
    await fetchAllRows(s.page);
    expect(s.calls.map((c) => c[0])).toEqual([0, 1000, 2000]);
  });

  it("flags truncation past MAX_UNBOUNDED_ROWS and past the page guard", async () => {
    const big = await fetchAllRows(server(MAX_UNBOUNDED_ROWS + 5).page);
    expect([big.rows.length, big.truncated]).toEqual([MAX_UNBOUNDED_ROWS, true]);
    const tiny = await fetchAllRows(server(600, 10).page);
    expect([tiny.rows.length, tiny.truncated]).toEqual([500, true]);
  });

  it("throws on a page error and on a missing count", async () => {
    await expect(fetchAllRows(async () => ({ data: [1], error: null, count: null }))).rejects.toThrow(/count/);
    await expect(
      fetchAllRows(async (from) => (from ? { data: null, error: { message: "boom" }, count: null } : { data: [1], error: null, count: 3 }))
    ).rejects.toEqual({ message: "boom" });
  });
});
