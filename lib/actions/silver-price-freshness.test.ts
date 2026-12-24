import { describe, it, expect, vi } from "vitest";

let role = "staff";
const from = vi.fn();
vi.mock("@/lib/auth/role", () => ({ getEffectiveRole: async () => role }));
vi.mock("@/lib/supabase/server", () => ({ getServiceClient: () => ({ schema: () => ({ from }) }) }));
vi.mock("@/lib/dev/context", () => ({ getDevShopId: () => "shop" }));
vi.mock("server-only", () => ({}));

import { getSilverPriceFreshness } from "./silver-price-history";

describe("getSilverPriceFreshness", () => {
  it("staff ถูกปฏิเสธโดยไม่ยิง DB", async () => {
    role = "staff";
    expect((await getSilverPriceFreshness()).ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
  });
  it("owner: ไม่มีแถว = lastUpdate null", async () => {
    role = "owner";
    const q = { select: () => q, eq: () => q, order: () => q, limit: async () => ({ data: [], error: null }) };
    from.mockReturnValue(q);
    expect(await getSilverPriceFreshness()).toEqual({ ok: true, data: { lastUpdate: null, missed: 0 } });
  });
});
