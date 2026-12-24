import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ getServiceClient: () => ({ schema: () => ({ rpc }) }) }));

import { POST } from "./route";

const item = { kind: "แหวน", metal: "silver", qty: 50, weightG: 4.5, polish: "เรียบ", plating: null, gemTier: null, gemCount: 0, hasGems: false };
function req(body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost/api/oem-estimate/price", {
    method: "POST",
    headers: { host: "localhost", origin: "http://localhost", "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.stubEnv("DEV_SHOP_ID", "shop-1");
  vi.spyOn(console, "error").mockImplementation(() => {});
  rpc.mockReset().mockResolvedValue({
    data: {
      status: "ok", total_thb: 1500,
      items: [{ estimate_thb: 1500, cost: 1, reason: "floor_qty" }], margin: 0.5, floors: {}, missing: [],
    },
    error: null,
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/oem-estimate/price", () => {
  it("ตอบเฉพาะ field ที่กำหนด ไม่พาของภายในออกไป · no-store · ส่ง ip เป็น hash", async () => {
    const res = await POST(req({ items: [item] }, { "x-forwarded-for": "192.0.2.1" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ items: [{ estimateThb: 1500 }], totalThb: 1500 });
    expect(rpc).toHaveBeenCalledWith("oem_web_estimate", { p_shop_id: "shop-1", p_ip_hash: expect.stringMatching(/^[0-9a-f]{64}$/), p_items: [item] });
  });

  it("weightG null: แบบนั้นและยอดรวมเป็น null", async () => {
    rpc.mockResolvedValue({ data: { status: "ok", total_thb: null, items: [{ estimate_thb: null }] }, error: null });
    const res = await POST(req({ items: [{ ...item, weightG: null }] }));
    expect(await res.json()).toEqual({ items: [{ estimateThb: null }], totalThb: null });
  });

  it.each([
    ["ข้าม origin", req({ items: [item] }, { origin: "http://evil.example" }), 403],
    ["เกิน 8 KB", req("x".repeat(8 * 1024 + 1)), 413],
    ["JSON เสีย", req("{"), 400],
    ["metal ต้องห้าม", req({ items: [{ ...item, metal: "gold" }] }), 400],
    ["key เกิน", req({ items: [{ ...item, marginPct: 0 }] }), 400],
  ])("%s -> ไม่แตะ DB", async (_name, request, status) => {
    expect((await POST(request)).status).toBe(status);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rate limit -> 429 + Retry-After", async () => {
    rpc.mockResolvedValue({ data: { status: "rate_limited" }, error: null });
    const res = await POST(req({ items: [item] }));
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it.each([
    [{ data: null, error: { code: "42P01", message: "secret table detail" } }],
    [{ data: { status: "weird" }, error: null }],
  ])("DB พัง -> 500 ข้อความกลาง ไม่มีรายละเอียด DB", async (result) => {
    rpc.mockResolvedValue(result);
    const res = await POST(req({ items: [item] }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, reason: "server" });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("secret table");
  });
});
