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
    expect((await calcPrices(Array(101).fill(bar))).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});
