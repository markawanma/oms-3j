// action หน้าแบบของ 3J (D2 P3) — ปฏิเสธไม่ใช่ทีม · actor/shop ที่ server · save ล้ม = ไม่ revalidate · save สำเร็จ = revalidate 1 ครั้ง · ไม่แน่ใจผล = unknown_outcome · ห้ามเรียก DB จริง
import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const role = vi.fn();
const sessionUser = vi.fn();
const requireSession = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  getServiceClient: () => ({ schema: () => ({ rpc }), auth: { admin: { getUserById: vi.fn().mockResolvedValue({ data: { user: { email: "owner@example.test" } } }) } } }),
}));
vi.mock("@/lib/dev/context", () => ({ getDevShopId: () => "00000000-0000-0000-0000-000000000001" }));
vi.mock("@/lib/auth/role", () => ({ getEffectiveRole: () => role() }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: () => sessionUser(), requireSessionIfGateOn: () => requireSession() }));
const revalidateTag = vi.fn();
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a), revalidateTag: (...a: unknown[]) => revalidateTag(...a), unstable_cache: (fn: unknown) => fn }));

import { getShowcaseAdmin, saveShowcaseSet } from "./ring-builder";
import { SHOWCASE_CACHE_TAG } from "@/lib/ring-builder/showcase/catalog-server";
import { SHOWCASE_UNKNOWN_OUTCOME } from "@/lib/ring-builder/admin-ui";
import type { ShowcaseSaveInput, ShowcaseSaveItem } from "@/lib/ring-builder/showcase/admin-types";

const ACTOR = "99999999-8888-7777-6666-555555555555";
const item = (key: string, over: Partial<ShowcaseSaveItem> = {}): ShowcaseSaveItem => ({
  key, name: `แบบ ${key}`, short_name: key, price_thb: 950, size_min: 50, size_max: 60, lead_days: 21, is_enabled: true, is_default: key === "solitaire", sort: 10, ...over,
});
const input = (over: Partial<ShowcaseSaveInput> = {}): ShowcaseSaveInput => ({ expectedVersion: 3, confirmBigChange: false, items: [item("solitaire"), item("bypass2", { sort: 20 })], ...over });

const rawDesign = (key: string, sort: number) => ({
  key, name: `แบบ ${key}`, short_name: key, size_min: 50, size_max: 60, lead_days: 21, is_enabled: true, is_default: key === "solitaire", sort,
  updated_at: "2026-12-01T00:00:00.000000Z", updated_by: null, price_thb: 950, price_since: "2026-12-01T00:00:00.000000Z", price_history: [{ price_thb: 950, effective_from: "2026-12-01T00:00:00.000000Z", created_by: null }],
});
const rawPayload = (changed = true) => ({
  config_version: 4, as_of: "2026-12-02T00:00:00.000000Z", designs: [rawDesign("solitaire", 10), rawDesign("bypass2", 20)],
  audit: [{ id: 4, actor: ACTOR, action: "save", before: { bypass2: { price_thb: 890 } }, after: { bypass2: { price_thb: 950 } }, created_at: "2026-12-02T00:00:00.000000Z" }],
  ok: true, changed,
});
const hintErr = (hint: string) => ({ data: null, error: { code: "22023", hint, message: "ข้อความดิบ ห้ามหลุด" } });

beforeEach(() => {
  rpc.mockReset();
  role.mockReset().mockResolvedValue("owner");
  sessionUser.mockReset().mockResolvedValue({ id: ACTOR });
  requireSession.mockReset().mockResolvedValue(undefined);
  revalidateTag.mockReset();
  revalidatePath.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("สิทธิ์", () => {
  it.each(["staff", undefined, null, "OWNER"])("ไม่ใช่ทีม (%s) → ปฏิเสธ ไม่แตะ DB ไม่ revalidate", async (r) => {
    role.mockResolvedValue(r);
    expect((await getShowcaseAdmin()).ok).toBe(false);
    expect((await saveShowcaseSet(input())).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });
  it("ไม่มี session → ปฏิเสธ", async () => {
    requireSession.mockRejectedValue(new Error("no"));
    expect((await saveShowcaseSet(input())).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("saveShowcaseSet", () => {
  it("สำเร็จ + changed → revalidate tag 1 ครั้ง · actor/shop ใส่ที่ server · p_items ประกอบ allowlist", async () => {
    rpc.mockResolvedValue({ data: rawPayload(), error: null });
    const res = await saveShowcaseSet({ ...input(), p_actor: "evil", p_shop_id: "evil" } as unknown as ShowcaseSaveInput);
    expect(res.ok).toBe(true);
    expect(revalidateTag).toHaveBeenCalledTimes(1);
    expect(revalidateTag).toHaveBeenCalledWith(SHOWCASE_CACHE_TAG);
    const [fn, args] = rpc.mock.calls[0];
    expect(fn).toBe("rb_showcase_save");
    expect(args.p_actor).toBe(ACTOR);
    expect(args.p_shop_id).toBe("00000000-0000-0000-0000-000000000001");
    expect(args.p_expected_version).toBe(3);
    expect(args.p_confirm_big_change).toBe(false);
    expect(Object.keys(args.p_items[0]).sort()).toEqual(["is_default", "is_enabled", "key", "lead_days", "name", "price_thb", "short_name", "size_max", "size_min", "sort"]);
    if (res.ok) {
      expect(res.data.changed).toBe(true);
      expect(res.data.revalidated).toBe(true);
      expect(res.data.payload.configVersion).toBe(4);
      expect(res.data.payload.audit[0].actorLabel).toBe("owner@example.test");
      expect(JSON.stringify(res.data)).not.toContain(ACTOR); // uuid ไม่ไป client
    }
  });
  it("changed=false → ไม่ revalidate (ไม่มีอะไรเปลี่ยน)", async () => {
    rpc.mockResolvedValue({ data: rawPayload(false), error: null });
    const res = await saveShowcaseSet(input());
    expect(res.ok && res.data.changed).toBe(false);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
  it("revalidate ล้ม → ยัง ok แต่ revalidated=false (ไม่รายงานว่าบันทึกล้ม)", async () => {
    rpc.mockResolvedValue({ data: rawPayload(), error: null });
    revalidateTag.mockImplementation(() => {
      throw new Error("boom");
    });
    const res = await saveShowcaseSet(input());
    expect(res.ok && res.data.revalidated).toBe(false);
  });
  it.each(["stale_version", "big_change_unconfirmed", "price_invalid", "default_disabled", "none_enabled"])("DB ปฏิเสธ (%s) → ไม่ revalidate · code คงเดิม · ข้อความไทย ไม่ echo error ดิบ", async (hint) => {
    rpc.mockResolvedValue(hintErr(hint));
    const res = await saveShowcaseSet(input());
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe(hint);
      expect(res.error).not.toContain("ข้อความดิบ");
      expect(res.error).toMatch(/[\u0E00-\u0E7F]/);
    }
    expect(revalidateTag).not.toHaveBeenCalled();
  });
  it("ไม่มี hint (timeout/เน็ตหลุด) → unknown_outcome ไม่ revalidate", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "57014", message: "timeout" } });
    const res = await saveShowcaseSet(input());
    expect(res).toEqual({ ok: false, error: SHOWCASE_UNKNOWN_OUTCOME, code: "unknown_outcome" });
    expect(revalidateTag).not.toHaveBeenCalled();
  });
  it("ผลตอบกลับอ่านไม่ได้หลังบันทึก → unknown_outcome", async () => {
    rpc.mockResolvedValue({ data: { ok: true, changed: true }, error: null });
    const res = await saveShowcaseSet(input());
    expect(!res.ok && res.code).toBe("unknown_outcome");
  });
  it("changed=true แต่ payload อ่านไม่ได้ → ยัง revalidate แล้วคืน unknown_outcome", async () => {
    rpc.mockResolvedValue({ data: { ok: true, changed: true }, error: null });
    const res = await saveShowcaseSet(input());
    expect(!res.ok && res.code).toBe("unknown_outcome");
    expect(revalidateTag).toHaveBeenCalledTimes(1);
  });
  it("changed=false + payload อ่านไม่ได้ / RPC error → ไม่ revalidate", async () => {
    rpc.mockResolvedValue({ data: { ok: true, changed: false }, error: null });
    expect((await saveShowcaseSet(input())).ok).toBe(false);
    rpc.mockResolvedValue({ data: null, error: { code: "57014", message: "t" } });
    expect((await saveShowcaseSet(input())).ok).toBe(false);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
  it("ส่ง confirmBigChange=true → ส่ง p_confirm_big_change=true", async () => {
    rpc.mockResolvedValue({ data: rawPayload(), error: null });
    await saveShowcaseSet(input({ confirmBigChange: true }));
    expect(rpc.mock.calls[0][1].p_confirm_big_change).toBe(true);
  });
  it.each([
    ["items ว่าง", { items: [] }],
    ["ไม่ใช่ array", { items: "x" as unknown as ShowcaseSaveItem[] }],
    ["version ติดลบ", { expectedVersion: -1 }],
    ["version ทศนิยม", { expectedVersion: 1.5 }],
    ["confirm ไม่ใช่ boolean", { confirmBigChange: "true" as unknown as boolean }],
    ["ฟิลด์เกิน", { items: [{ ...item("solitaire"), extra: 1 } as unknown as ShowcaseSaveItem] }],
    ["ฟิลด์ขาด", { items: [(({ sort: _s, ...r }) => r)(item("solitaire")) as unknown as ShowcaseSaveItem] }],
    ["ราคาเป็นสตริง", { items: [item("solitaire", { price_thb: "890" as unknown as number })] }],
    ["ราคา NaN", { items: [item("solitaire", { price_thb: Number.NaN })] }],
    ["key แปลก", { items: [item("Bad-Key")] }],
    ["flag ไม่ใช่ boolean", { items: [item("solitaire", { is_enabled: 1 as unknown as boolean })] }],
  ])("รูปร่างผิด (%s) → ปฏิเสธก่อนถึง DB", async (_n, over) => {
    const res = await saveShowcaseSet(input(over as Partial<ShowcaseSaveInput>));
    expect(res.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });
  it("U7: เปิดแบบที่โค้ดไม่รู้จัก → ปฏิเสธ (unknown_key) · ส่งค่าเดิมแบบปิดผ่านได้", async () => {
    const r1 = await saveShowcaseSet(input({ items: [item("solitaire"), item("ghost", { is_enabled: true, is_default: false })] }));
    expect(!r1.ok && r1.code).toBe("unknown_key");
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValue({ data: rawPayload(), error: null });
    const r2 = await saveShowcaseSet(input({ items: [item("solitaire"), item("ghost", { is_enabled: false, is_default: false })] }));
    expect(r2.ok).toBe(true);
  });
});

describe("getShowcaseAdmin", () => {
  it("สำเร็จ → payload ครบ · เรียก rb_showcase_admin", async () => {
    rpc.mockResolvedValue({ data: rawPayload(), error: null });
    const res = await getShowcaseAdmin();
    expect(res.ok && res.data.designs.length).toBe(2);
    expect(rpc.mock.calls[0][0]).toBe("rb_showcase_admin");
  });
  it("payload ผิดรูป (ราคาเป็นสตริง) → ล้มทั้งก้อน ไม่ส่งข้อมูลครึ่งๆ", async () => {
    const bad = rawPayload();
    (bad.designs[0] as { price_thb: unknown }).price_thb = "950";
    rpc.mockResolvedValue({ data: bad, error: null });
    expect((await getShowcaseAdmin()).ok).toBe(false);
  });
  it("42501 → ข้อความสิทธิ์ไม่พอ", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "42501", hint: "rb_actor_forbidden", message: "x" } });
    const res = await getShowcaseAdmin();
    expect(!res.ok && res.error).toContain("สิทธิ์ไม่พอ");
  });
});

// 🔴 เงื่อนไข security: revalidateShowcaseCatalog ห้ามอยู่/ถูก re-export ในไฟล์ "use server" (ทุก export จะกลายเป็น action สาธารณะ) — เรียกจากภายใน action เดียวเท่านั้น
describe("revalidateShowcaseCatalog ไม่รั่วเป็น action สาธารณะ", () => {
  it("ผู้เรียกที่ไม่ใช่ test = lib/actions/ring-builder.ts ที่เดียว · ไฟล์ catalog-server ไม่ใช่ use server · action ไม่ export ฟังก์ชันนี้", async () => {
    const { readdirSync, readFileSync, statSync } = await import("node:fs");
    const { join, relative } = await import("node:path");
    const out: string[] = [];
    const walk = (d: string) => {
      for (const n of readdirSync(d)) {
        if (n === "node_modules" || n === ".next" || n.startsWith(".")) continue;
        const p = join(d, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(n) && !/\.test\./.test(n)) out.push(p);
      }
    };
    for (const d of ["app", "lib", "components"]) walk(join(process.cwd(), d));
    const users = out.filter((f) => /revalidateShowcaseCatalog/.test(readFileSync(f, "utf8"))).map((f) => relative(process.cwd(), f).split("\\").join("/")).sort();
    expect(users).toEqual(["lib/actions/ring-builder.ts", "lib/ring-builder/showcase/catalog-server.ts"]);
    expect(/^\s*["']use server["']/m.test(readFileSync(join(process.cwd(), "lib/ring-builder/showcase/catalog-server.ts"), "utf8"))).toBe(false);
    const act = readFileSync(join(process.cwd(), "lib/actions/ring-builder.ts"), "utf8");
    expect(act).not.toMatch(/export\s*\{[^}]*revalidateShowcaseCatalog|export\s+\*\s+from|export\s+(?:async\s+)?function\s+revalidateShowcaseCatalog/);
  });
});
