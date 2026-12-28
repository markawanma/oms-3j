import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { read } from "@/lib/gem-balance/engine";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ getServiceClient: () => ({ schema: () => ({ rpc }) }) }));
vi.mock("@/lib/dev/context", () => ({ getDevShopId: () => "shop-1" }));

import { POST } from "./route";

const SECRET = "s".repeat(64);
const token = (ageMs = 10_000) => {
  const t = String(Date.now() - ageMs);
  return `${t}.${createHmac("sha256", SECRET).update(t).digest("hex")}`;
};
const good = () => ({ token: token(), hp: "", engineVersion: "gb-0.5", goal: "wealth", dm: "wood", level: "weak", climate: null, src: "card", repeat: false });

function post(body: unknown, headers: Record<string, string> = { origin: "https://tools.example" }) {
  return POST(
    new NextRequest("https://tools.example/api/gem-balance/submit", {
      method: "POST",
      headers: { host: "tools.example", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.stubEnv("GEM_QUIZ_TOKEN_SECRET", SECRET);
  rpc.mockReset().mockResolvedValue({ error: null });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/gem-balance/submit", () => {
  it("สำเร็จ 204 · parameter ประกอบทีละ field — พลอย/วันเกิดจาก client ถูกทิ้ง", async () => {
    const res = await post({ ...good(), y: 1990, pv: "เชียงใหม่", natal_top: ["ruby"], p_shop_id: "evil" });
    expect(res.status).toBe(204);
    const [name, args] = rpc.mock.calls[0];
    expect(name).toBe("gem_balance_submit");
    expect(Object.keys(args).sort()).toEqual(
      ["p_dm", "p_engine_version", "p_goal", "p_goal_top", "p_is_repeat", "p_level", "p_natal_top", "p_shop_id", "p_src"],
    );
    expect(args.p_shop_id).toBe("shop-1");
    expect(args.p_natal_top).not.toContain("ruby");
  });

  it("พลอยที่ server คำนวณ = พลอยที่หน้าจอแสดง (รวมไม่ทราบเวลา)", async () => {
    const births = [
      { y: 1990, m: 6, d: 15, hh: 9, mm: 30, lon: 98.98 },
      { y: 1984, m: 1, d: 3, lon: 100.5 },
      { y: 2001, m: 11, d: 28, hh: 23, mm: 5, lon: 104.8 },
    ];
    for (const birth of births) {
      for (const goal of ["balance", "wealth", "focus"] as const) {
        rpc.mockClear();
        const r = read(birth, goal);
        await post({ ...good(), goal, dm: r.dayMaster.element, level: r.strength.level, climate: r.climate });
        expect(rpc.mock.calls[0][1].p_goal_top).toEqual(r.top);
        expect(rpc.mock.calls[0][1].p_natal_top).toEqual(read(birth, "balance").top);
      }
    }
  });

  it("kind=click → ลงตารางนับกด ไม่ปนผลแบบทดสอบ · ค่าผิด = 400 ไม่เขียน · token ผิดไม่เขียน", async () => {
    const click = () => ({ token: token(), hp: "", kind: "click", target: "line", gem: "garnet", status: "caution", src: "live" });
    expect((await post(click())).status).toBe(204);
    expect(rpc.mock.calls).toEqual([["gem_balance_click", { p_shop_id: "shop-1", p_target: "line", p_gem: "garnet", p_status: "caution", p_src: "live" }]]);
    rpc.mockClear();
    expect((await post({ ...click(), gem: "ruby" })).status).toBe(400);
    expect((await post({ ...click(), token: "x.y" })).status).toBe(400);
    expect((await post(click(), { origin: "https://evil.example" })).status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["goal", "__proto__"], ["goal", ["wealth"]], ["dm", "air"], ["dm", null], ["level", "mid"],
    ["climate", "ice"], ["climate", undefined], ["src", "ads"], ["repeat", "false"], ["engineVersion", 5],
  ])("ค่านอก whitelist %s=%j → 400 ไม่เขียน", async (key, value) => {
    expect((await post({ ...good(), [key]: value })).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("ด่านหน้า: origin · ขนาด · JSON · honeypot · token · เวอร์ชัน", async () => {
    const cases: [Parameters<typeof post>, number][] = [
      [[good(), { origin: "https://evil.example" }], 403],
      [[good(), {}], 403],
      [[{ ...good(), junk: "x".repeat(1100) }], 413],
      [["nope"], 400],
      [["[]"], 400],
      [["null"], 400],
      [[{ ...good(), hp: "bot" }], 204],
      [[{ ...good(), token: "1.abc" }], 400],
      [[{ ...good(), token: token(3 * 3600 * 1000) }], 400],
      [[{ ...good(), token: token(100) }], 204],
      [[{ ...good(), engineVersion: "gb-0.4" }], 409],
    ];
    for (const [args, status] of cases) expect((await post(...args)).status, JSON.stringify(args).slice(0, 120)).toBe(status);
    vi.stubEnv("GEM_QUIZ_TOKEN_SECRET", "");
    expect((await post(good())).status).toBe(503);
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([["P0001", 429], ["22023", 400], ["PGRST202", 500]])("RPC %s → %i ไม่ echo/log ข้อความ DB", async (code, status) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValue({ error: { code, message: "secret detail", details: "host" } });
    const res = await post(good());
    expect(res.status).toBe(status);
    expect(await res.text()).not.toContain("secret detail");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret detail");
  });
});

describe("นับการเปิด \"ถามบ่อย\"", () => {
  const faq = () => ({ token: token(), hp: "", kind: "faq", question: "day_chong", src: "live" });
  it("เรียกเฉพาะ RPC ของคำถาม ด้วย parameter 3 ตัว (field อื่นถูกทิ้ง)", async () => {
    const res = await post({ ...faq(), y: 1990, sex: "male", gem: "garnet" });
    expect(res.status).toBe(204);
    expect(rpc.mock.calls).toEqual([["gem_balance_faq_open", { p_shop_id: "shop-1", p_question: "day_chong", p_src: "live" }]]);
  });
  it.each([{ question: "nope" }, { question: undefined }, { src: "tiktok" }])("ค่าผิด %o = 400 ไม่แตะ DB", async (bad) => {
    expect((await post({ ...faq(), ...bad })).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("honeypot = 204 ไม่แตะ DB · token ผิด = 400", async () => {
    expect((await post({ ...faq(), hp: "bot" })).status).toBe(204);
    expect((await post({ ...faq(), token: "x" })).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("เกินเพดาน = 429 · RPC ยังไม่มี = 500 ไม่ throw", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValueOnce({ error: { code: "P0001" } });
    expect((await post(faq())).status).toBe(429);
    rpc.mockResolvedValueOnce({ error: { code: "PGRST202" } });
    expect((await post(faq())).status).toBe(500);
  });
});
