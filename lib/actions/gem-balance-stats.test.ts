import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn(), role: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ getServiceClient: () => ({ schema: () => ({ rpc: m.rpc }) }) }));
vi.mock("@/lib/dev/context", () => ({ getDevShopId: () => "shop-1" }));
vi.mock("@/lib/auth/role", () => ({ getEffectiveRole: m.role }));

import { getGemBalanceStats } from "./gem-balance-stats";

const input = { from: "2026-12-01", to: "2026-12-23", includeRepeat: false };
const raw = {
  respondents: 2, all_tied: 1, gems: [{ code: "garnet", count: 1 }], elements: [], goals: [], goal_gems: [],
  goal_all_tied: [], dm_levels: [], by_src: [], daily: [],
};

beforeEach(() => {
  m.rpc.mockReset().mockResolvedValue({ data: raw, error: null });
  m.role.mockReset().mockResolvedValue("owner");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getGemBalanceStats", () => {
  it("owner ได้ตัวเลขตาม RPC", async () => {
    const res = await getGemBalanceStats(input);
    expect(res).toMatchObject({ ok: true, data: { respondents: 2, allTied: 1, gems: [{ code: "garnet", count: 1 }] } });
  });
  it("staff ถูกปฏิเสธ ไม่แตะ DB", async () => {
    m.role.mockResolvedValue("staff");
    expect((await getGemBalanceStats(input)).ok).toBe(false);
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it.each([{ from: "x" }, { from: "2026-12-24" }])("ช่วงวันที่ผิด %j", async (bad) => {
    expect((await getGemBalanceStats({ ...input, ...bad })).ok).toBe(false);
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it.each([
    { data: null, error: { code: "PGRST202" } },
    { data: { ...raw, gems: [{ code: 1, count: 1 }] }, error: null },
    { data: null, error: null },
  ])("RPC ไม่มี/shape ผิด → ok:false ไม่ throw", async (reply) => {
    m.rpc.mockResolvedValue(reply);
    expect((await getGemBalanceStats(input)).ok).toBe(false);
  });
});

describe("ยอดกดปุ่ม", () => {
  it("RPC ยอดกดล้ม → สถิติหลักยังอยู่ ยอดกดเป็น null (โหลดไม่สำเร็จ)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    m.rpc.mockResolvedValueOnce({ data: raw, error: null }).mockResolvedValueOnce({ data: null, error: { code: "PGRST202" } });
    expect(await getGemBalanceStats(input)).toMatchObject({ ok: true, data: { clicks: null } });
  });
});

describe("ยอดเปิดถามบ่อย", () => {
  const faq = [{ code: "gem_wear", count: 3 }];
  const clicks = { data: [], error: null };
  it("RPC มี → ได้ตัวเลข", async () => {
    m.rpc.mockResolvedValueOnce({ data: raw, error: null }).mockResolvedValueOnce(clicks).mockResolvedValueOnce({ data: faq, error: null });
    expect(await getGemBalanceStats(input)).toMatchObject({ ok: true, data: { faq } });
  });
  it.each([
    ["RPC ยังไม่มี", () => Promise.resolve({ data: null, error: { code: "PGRST202" } })],
    ["throw", () => Promise.reject(new Error("network"))],
  ])("%s → สถิติหลักยังอยู่ ยอดเป็น null", async (_n, reply) => {
    m.rpc.mockResolvedValueOnce({ data: raw, error: null }).mockResolvedValueOnce(clicks).mockImplementationOnce(reply);
    expect(await getGemBalanceStats(input)).toMatchObject({ ok: true, data: { respondents: 2, faq: null } });
  });
});
