// calcPrices: เช็คสิทธิ์ก่อน · 1 รายการพังไม่ลากรายการอื่น · ผลเรียงตาม input · จำกัดจำนวน
import { describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
let role = "owner";
vi.mock("@/lib/auth/role", () => ({ getEffectiveRole: async () => role }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: async () => null }));
vi.mock("@/lib/dev/context", () => ({ getDevShopId: () => "shop-1" }));
vi.mock("@/lib/supabase/server", () => ({ getServiceClient: () => ({ schema: () => ({ rpc }) }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { calcPrices } from "./oem";

const bar = { metal: "silver999" as const, barSize: "1_baht" as const, qty: 1 };

describe("calcPrices", () => {
  it("keeps order and isolates a bad item", async () => {
    role = "owner";
    rpc.mockReset().mockResolvedValue({ data: {}, error: null });
    const r = await calcPrices([{ ...bar, qty: 0 }, bar]);
    expect(r.ok && r.data.map((x) => x.ok)).toEqual([false, true]);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("rejects non-members and oversize batches without touching the DB", async () => {
    rpc.mockReset();
    role = "staff";
    expect((await calcPrices([bar])).ok).toBe(false);
    role = "owner";
    expect((await calcPrices(Array(51).fill(bar))).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("caps parallel RPCs at 8 and isolates a malformed item", async () => {
    role = "owner";
    let active = 0;
    let peak = 0;
    rpc.mockReset().mockImplementation(async () => {
      peak = Math.max(peak, ++active);
      await new Promise((r) => setTimeout(r, 1));
      active--;
      return { data: {}, error: null };
    });
    const bad = { metal: "silver", itemKind: 123, polishTier: "x", qty: 1, weightG: 1 } as never;
    const r = await calcPrices([bad, ...Array(20).fill(bar)]);
    expect(r.ok && r.data.map((x) => x.ok)).toEqual([false, ...Array(20).fill(true)]);
    expect(peak).toBe(8);
  });
});
