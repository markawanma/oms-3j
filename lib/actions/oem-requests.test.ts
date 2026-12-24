import { beforeEach, describe, expect, it, vi } from "vitest";

const role = vi.fn();
vi.mock("@/lib/auth/role", () => ({ getEffectiveRole: () => role() }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: async () => ({ id: "actor-1" }) }));
vi.mock("@/lib/dev/context", () => ({ getDevShopId: () => "shop-1" }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const rpc = vi.fn();
const sign = vi.fn();
const remove = vi.fn();
const eq = vi.fn();
let row: unknown = null;
const builder = () => {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "order"]) b[m] = () => b;
  b.eq = (...a: unknown[]) => (eq(...a), b);
  b.limit = async () => ({ data: row ? [row] : [], error: null });
  b.maybeSingle = async () => ({ data: row, error: null });
  return b;
};
const client = vi.fn(() => ({
  schema: () => ({ from: () => builder(), rpc: (...a: unknown[]) => rpc(...a) }),
  storage: { from: () => ({ createSignedUrls: (...a: unknown[]) => sign(...a), remove: (...a: unknown[]) => remove(...a) }) },
}));
vi.mock("@/lib/supabase/server", () => ({ getServiceClient: () => client() }));

import {
  deleteOemRequest,
  getOemRequest,
  getOemRequestPrefill,
  getOemWebSetting,
  linkOemRequestQuote,
  listOemRequests,
  saveOemWebSetting,
  setOemRequestStatus,
} from "./oem-requests";

const ID = "11111111-1111-4111-8111-111111111111";
const item = { kind: "ต่างหู", metal: "silver", qty: 2, weightG: 1.5, polish: "เรียบ", plating: null, gemTier: null, gemCount: 0, hasGems: true, estimateThb: null };
const tiers = [{ minQty: 1, makingThbPerGram: 2 }, { minQty: 3, makingThbPerGram: 1 }];

beforeEach(() => {
  vi.clearAllMocks();
  role.mockResolvedValue("owner");
  row = {
    id: ID, created_at: "2026-01-01T00:00:00Z", name: "ก", phone: null, line_id: "a", status: "new", email_status: "sent",
    shown_total: null, quote_id: null, items: [item], email: null, detail: null, price_note: null,
    photos: [`shop-1/${ID}/1.jpg`, "other-shop/x/1.jpg"],
  };
});

describe("oem-requests actions", () => {
  it("staff ถูกปฏิเสธทุก action โดยไม่แตะ DB", async () => {
    role.mockResolvedValue("staff");
    const results = await Promise.all([
      listOemRequests("new"), getOemRequest(ID), setOemRequestStatus(ID, "spam"), linkOemRequestQuote(ID, ID),
      getOemRequestPrefill(ID), getOemWebSetting(), saveOemWebSetting({ tiers, webPriceEnabled: true }), deleteOemRequest(ID),
    ]);
    expect(results.every((r) => !r.ok)).toBe(true);
    expect(client).not.toHaveBeenCalled();
  });

  it("รูป: เซ็นเฉพาะ path ของร้าน+คำขอนั้น · อ่านด้วย shop_id · รายการบอกว่ามีพลอย", async () => {
    sign.mockResolvedValue({ data: [{ path: `shop-1/${ID}/1.jpg`, signedUrl: "https://signed" }], error: null });
    const r = await getOemRequest(ID);
    expect(r.ok && r.data.photoUrls).toEqual(["https://signed"]);
    expect(sign).toHaveBeenCalledWith([`shop-1/${ID}/1.jpg`], 900);
    expect(eq).toHaveBeenCalledWith("shop_id", "shop-1");
    const list = await listOemRequests("new");
    expect(list.ok && list.data.rows[0].hasGems).toBe(true);
  });

  it("status/link เรียก RPC ด้วย actor จาก session", async () => {
    rpc.mockResolvedValue({ error: null });
    await setOemRequestStatus(ID, "closed");
    await linkOemRequestQuote(ID, ID);
    expect(rpc.mock.calls).toEqual([
      ["oem_web_request_update", { p_shop_id: "shop-1", p_id: ID, p_status: "closed", p_quote_id: null, p_actor_id: "actor-1" }],
      ["oem_web_request_update", { p_shop_id: "shop-1", p_id: ID, p_status: null, p_quote_id: ID, p_actor_id: "actor-1" }],
    ]);
  });

  it("prefill แปลงคู่→ชิ้นด้วย RPC ของ DB ไม่คูณเอง", async () => {
    rpc.mockResolvedValue({ data: { metal: "silver", item_kind: "ต่างหู", qty: 4, weight_g: 1.5, polish_tier: "เรียบ", plating_type: null, gem_tier: null, gem_count: 0 }, error: null });
    const r = await getOemRequestPrefill(ID);
    expect(rpc).toHaveBeenCalledWith("oem_web_calc_input", { p_item: item });
    expect(r.ok && r.data.inputs[0]).toMatchObject({ qty: 4, itemKind: "ต่างหู", weightG: 1.5 });
  });

  it("บันทึกขั้นกำเหน็จตามสัญญา oem_setting_set_web", async () => {
    rpc.mockResolvedValue({ error: null });
    expect((await saveOemWebSetting({ tiers, webPriceEnabled: false })).ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith("oem_setting_set_web", { p_shop_id: "shop-1", p_tiers: tiers, p_enabled: false, p_actor_id: "actor-1" });
  });

  it.each([
    [[]],
    [Array.from({ length: 6 }, (_, i) => ({ minQty: i + 1, makingThbPerGram: 1 }))],
    [[{ minQty: 0, makingThbPerGram: 1 }]],
    [[{ minQty: 1.5, makingThbPerGram: 1 }]],
    [[{ minQty: 1, makingThbPerGram: 0 }]],
    [[{ minQty: 1, makingThbPerGram: NaN }]],
    [[{ minQty: 2, makingThbPerGram: 1 }, { minQty: 2, makingThbPerGram: 1 }]],
    [[{ minQty: 3, makingThbPerGram: 1 }, { minQty: 2, makingThbPerGram: 1 }]],
  ])("ขั้นที่ผิด %j ไม่ถึง DB", async (bad) => {
    expect((await saveOemWebSetting({ tiers: bad, webPriceEnabled: true })).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("deleteOemRequest", () => {
  beforeEach(() => {
    remove.mockResolvedValue({ error: null });
    rpc.mockImplementation(async (name: string) => ({ data: name === "oem_web_request_claim" ? [ID] : 1, error: null }));
  });

  it("id ผิดรูปแบบ = ไม่แตะ Storage/DB", async () => {
    expect((await deleteOemRequest("x")).ok).toBe(false);
    expect(client).not.toHaveBeenCalled();
  });

  it("จอง → ลบรูป → ลบแถวแบบไม่จำกัดอายุ", async () => {
    expect((await deleteOemRequest(ID)).ok).toBe(true);
    expect(remove).toHaveBeenCalledWith([1, 2, 3].map((n) => `shop-1/${ID}/${n}.jpg`));
    expect(rpc).toHaveBeenCalledWith("oem_web_request_delete", { p_shop_id: "shop-1", p_ids: [ID], p_expired_only: false });
    expect(rpc.mock.calls[0]).toEqual(["oem_web_request_claim", { p_shop_id: "shop-1", p_id: ID, p_limit: 20 }]);
    expect(rpc.mock.invocationCallOrder[0]).toBeLessThan(remove.mock.invocationCallOrder[0]);
    expect(remove.mock.invocationCallOrder[0]).toBeLessThan(rpc.mock.invocationCallOrder[1]);
  });

  it("ลบรูปไม่สำเร็จ = ไม่ลบแถว", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    remove.mockResolvedValue({ error: { message: "down" } });
    expect((await deleteOemRequest(ID)).ok).toBe(false);
    expect(rpc.mock.calls.map((c) => c[0])).toEqual(["oem_web_request_claim"]);
  });

  it("ไม่มีแถวถูกลบ = บอกว่าไม่พบ", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    expect(await deleteOemRequest(ID)).toEqual({ ok: false, error: "ไม่พบคำขอนี้" });
  });
});
