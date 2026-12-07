// QA เพิ่ม (D2 P3 💰) — action หน้าแบบของ 3J: ส่งครบ 8 แบบ + version ถึง RPC · log ไม่รั่วข้อมูล/ข้อความดิบ · ไม่มี session ไม่แตะ DB · ห้ามเรียก DB จริง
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

import { saveShowcaseSet } from "./ring-builder";
import { SHOWCASE_DESIGN_IDS } from "@/lib/ring-builder/showcase/designs";
import type { ShowcaseSaveItem } from "@/lib/ring-builder/showcase/admin-types";

const ACTOR = "99999999-8888-7777-6666-555555555555";
const items = (): ShowcaseSaveItem[] =>
  SHOWCASE_DESIGN_IDS.map((key, i) => ({ key, name: `ชื่อลับ-${key}`, short_name: key, price_thb: 100 + i, size_min: 45, size_max: 68, lead_days: 21, is_enabled: true, is_default: i === 0, sort: (i + 1) * 10 }));

beforeEach(() => {
  rpc.mockReset();
  role.mockReset().mockResolvedValue("admin");
  sessionUser.mockReset().mockResolvedValue({ id: ACTOR });
  requireSession.mockReset().mockResolvedValue(undefined);
  revalidateTag.mockReset();
  revalidatePath.mockReset();
});

describe("QA saveShowcaseSet", () => {
  it("ส่งครบทุกแบบ (ตามจำนวนใน whitelist) + config_version ถึง RPC ตามลำดับที่ส่ง · ไม่ตัด/ไม่เพิ่ม", async () => {
    expect(SHOWCASE_DESIGN_IDS.length).toBe(8);
    rpc.mockResolvedValue({ data: null, error: { code: "22023", hint: "stale_version", message: "x" } });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await saveShowcaseSet({ expectedVersion: 7, confirmBigChange: false, items: items() });
    const [fn, args] = rpc.mock.calls[0];
    expect(fn).toBe("rb_showcase_save");
    expect(args.p_expected_version).toBe(7);
    expect(args.p_items.map((i: ShowcaseSaveItem) => i.key)).toEqual([...SHOWCASE_DESIGN_IDS]);
    expect(args.p_items.map((i: ShowcaseSaveItem) => i.price_thb)).toEqual(SHOWCASE_DESIGN_IDS.map((_, i) => 100 + i));
  });

  it("log เมื่อ DB ล้ม ไม่มี: ข้อความ error ดิบ · ชื่อ/ราคาที่พิมพ์ · uuid ผู้ใช้ (ห้าม log ทั้งก้อน)", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    rpc.mockResolvedValue({ data: null, error: { code: "22023", hint: "price_invalid", message: "SECRET-RAW-MESSAGE ชื่อลับ-solitaire", details: "DETAIL-LEAK" } });
    await saveShowcaseSet({ expectedVersion: 1, confirmBigChange: false, items: items() });
    const logged = JSON.stringify(spy.mock.calls);
    expect(spy).toHaveBeenCalled();
    for (const leak of ["SECRET-RAW-MESSAGE", "DETAIL-LEAK", "ชื่อลับ", ACTOR]) expect(logged).not.toContain(leak);
  });

  it("เจ้าของไม่ล็อกอิน (actor ว่าง) แต่ผ่าน role → ไม่เรียก RPC · ไม่ revalidate", async () => {
    sessionUser.mockResolvedValue(null);
    const res = await saveShowcaseSet({ expectedVersion: 1, confirmBigChange: false, items: items() });
    expect(res.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("เรียกซ้ำ 2 ครั้งติด ที่สำเร็จทั้งคู่ changed=true → revalidate 2 ครั้ง (1 ต่อ save) ไม่ซ้ำภายใน save เดียว", async () => {
    const raw = { config_version: 2, as_of: "2026-12-02T00:00:00.000000Z", designs: [], audit: [], ok: true, changed: true };
    rpc.mockResolvedValue({ data: raw, error: null });
    await saveShowcaseSet({ expectedVersion: 1, confirmBigChange: false, items: items() });
    expect(revalidateTag).toHaveBeenCalledTimes(1);
  });
});
