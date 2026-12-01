// D2 P2 — catalog-server.ts: DB ช้า/ล่ม/payload ผิด → safe (ไม่ throw ไม่ 500) · H18 safe ไม่ถูก cache ค้าง · log เฉพาะ code · ไม่มี env = safe · revalidate tag สำหรับ P3
// mock next/cache ให้เลียนแบบ unstable_cache จริงในข้อที่สำคัญ: "จำค่าเมื่อ resolve เท่านั้น — throw = ไม่จำ"
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SEED_RAW } from "../testing/catalog.fixture";

const h = vi.hoisted(() => ({
  store: new Map<string, unknown>(),
  rpc: vi.fn(),
  revalidateTag: vi.fn(),
  shop: vi.fn(() => "11111111-1111-1111-1111-111111111111"),
  cacheOpts: [] as { keyParts: string[]; opts: { revalidate?: number; tags?: string[] } }[],
}));

vi.mock("next/cache", () => ({
  unstable_cache: (fn: (...a: unknown[]) => Promise<unknown>, keyParts: string[], opts: { revalidate?: number; tags?: string[] }) => {
    h.cacheOpts.push({ keyParts, opts });
    return async (...args: unknown[]) => {
      const k = JSON.stringify([keyParts, args]);
      if (h.store.has(k)) return h.store.get(k);
      const v = await fn(...args); // throw = ไม่ถึงบรรทัดถัดไป = ไม่จำ (เหมือนของจริง)
      h.store.set(k, v);
      return v;
    };
  },
  revalidateTag: h.revalidateTag,
}));
vi.mock("@/lib/supabase/server", () => ({
  getServiceClient: () => ({
    schema: (s: string) => ({
      rpc: (name: string, args: unknown) => ({ abortSignal: (sig: AbortSignal) => h.rpc(s, name, args, sig) }),
    }),
  }),
}));
vi.mock("@/lib/dev/context", () => ({ getDevShopId: h.shop }));

import { SHOWCASE_CACHE_TAG, SHOWCASE_FETCH_TIMEOUT_MS, SHOWCASE_REVALIDATE_SECONDS, fetchShowcaseCatalogLive, getShowcaseCatalog, revalidateShowcaseCatalog } from "./catalog-server";

const ok = () => Promise.resolve({ data: SEED_RAW, error: null });
let errSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  h.store.clear();
  h.rpc.mockReset();
  h.revalidateTag.mockReset();
  h.shop.mockReset();
  h.shop.mockImplementation(() => "11111111-1111-1111-1111-111111111111");
  errSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.useRealTimers();
});

describe("getShowcaseCatalog — สำเร็จ", () => {
  it("เรียก analytics.rb_showcase_public ด้วย shop จาก server (p_at null) · ได้ catalog live 8 แบบ 790/890", async () => {
    h.rpc.mockImplementation(ok);
    const c = await getShowcaseCatalog();
    expect(c.mode).toBe("live");
    expect(c.designs).toHaveLength(8);
    expect(c.designs.find((d) => d.id === "solitaire")?.priceThb).toBe(790);
    expect(c.designs.find((d) => d.id === "bypass2")?.priceThb).toBe(890);
    expect(h.rpc).toHaveBeenCalledTimes(1);
    const [schema, name, args] = h.rpc.mock.calls[0];
    expect(schema).toBe("analytics");
    expect(name).toBe("rb_showcase_public");
    expect(args).toEqual({ p_shop_id: "11111111-1111-1111-1111-111111111111", p_at: null });
    expect(errSpy).not.toHaveBeenCalled();
  });
  it("cache: ครั้งที่สองไม่ยิง DB · cache ใช้ tag rb-showcase + revalidate 60 วิ (ห้าม \"use cache\")", async () => {
    h.rpc.mockImplementation(ok);
    await getShowcaseCatalog();
    await getShowcaseCatalog();
    expect(h.rpc).toHaveBeenCalledTimes(1);
    expect(h.cacheOpts[0].opts).toEqual({ revalidate: SHOWCASE_REVALIDATE_SECONDS, tags: [SHOWCASE_CACHE_TAG] });
    expect(SHOWCASE_REVALIDATE_SECONDS).toBe(60);
    expect(SHOWCASE_CACHE_TAG).toBe("rb-showcase");
    expect(h.cacheOpts[0].keyParts).toEqual(["rb-showcase"]);
  });
  it("payload มี key นอก whitelist / แบบผิดรูป → ถูกทิ้งทีละแถว (ไม่ทำให้ทั้งหน้าล้ม)", async () => {
    h.rpc.mockImplementation(() => Promise.resolve({ data: { ...SEED_RAW, designs: [...SEED_RAW.designs, { ...SEED_RAW.designs[1], key: "ninja" }, { ...SEED_RAW.designs[2], price_thb: "NaN" }] }, error: null }));
    const c = await getShowcaseCatalog();
    expect(c.mode).toBe("live");
    expect(c.designs.map((d) => d.id)).toEqual(SEED_RAW.designs.map((d) => d.key));
  });
});

describe("getShowcaseCatalog — ล้ม → safe ไม่ throw (N3)", () => {
  const noDigitsBaht = (c: Awaited<ReturnType<typeof getShowcaseCatalog>>) => {
    expect(c.mode).toBe("safe");
    expect(c.designs.length).toBeGreaterThan(0);
    expect(c.designs.every((d) => d.priceThb === null && d.leadDays === null)).toBe(true);
    expect(JSON.stringify(c)).not.toMatch(/บาท|วัน/);
  };
  it("RPC error: log เฉพาะ code (ไม่มี message/PII) · คืน safe", async () => {
    h.rpc.mockImplementation(() => Promise.resolve({ data: null, error: { code: "42501", message: "permission denied for table pii_customer: สมชาย 0812345678", details: "secret", hint: "h" } }));
    noDigitsBaht(await getShowcaseCatalog());
    expect(errSpy).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(errSpy.mock.calls[0]);
    expect(logged).toContain("rpc:42501");
    expect(logged).not.toMatch(/สมชาย|0812345678|permission denied|secret/);
  });
  it("network throw · payload ไม่ใช่ object · designs ว่าง · designs ไม่ผ่านด่านเลย → safe", async () => {
    for (const impl of [
      () => Promise.reject(new Error("fetch failed ECONNRESET")),
      () => Promise.resolve({ data: "oops", error: null }),
      () => Promise.resolve({ data: null, error: null }),
      () => Promise.resolve({ data: { ...SEED_RAW, designs: [] }, error: null }),
      () => Promise.resolve({ data: { ...SEED_RAW, designs: [{ key: "bypass2" }, null] }, error: null }),
    ]) {
      h.store.clear();
      h.rpc.mockImplementation(impl);
      noDigitsBaht(await getShowcaseCatalog());
    }
  });
  it("DB ช้าเกิน 2 วิ → safe (abort signal ถูกยิง) · ไม่รอ DB", async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | null = null;
    h.rpc.mockImplementation((_s: string, _n: string, _a: unknown, sig: AbortSignal) => {
      signal = sig;
      return new Promise(() => undefined); // ไม่ตอบเลย
    });
    const p = getShowcaseCatalog();
    await vi.advanceTimersByTimeAsync(SHOWCASE_FETCH_TIMEOUT_MS - 1);
    expect(signal!.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    noDigitsBaht(await p);
    expect(signal!.aborted).toBe(true);
    expect(SHOWCASE_FETCH_TIMEOUT_MS).toBe(2000);
    expect(JSON.stringify(errSpy.mock.calls[0])).toContain("timeout");
  });
  it("ไม่มี env (getDevShopId throw) → safe · ไม่ยิง DB · ไม่ throw", async () => {
    h.shop.mockImplementation(() => {
      throw new Error("DEV_SHOP_ID is not set");
    });
    noDigitsBaht(await getShowcaseCatalog());
    expect(h.rpc).not.toHaveBeenCalled();
    expect(JSON.stringify(errSpy.mock.calls[0])).not.toContain("DEV_SHOP_ID");
  });
});

describe("H18 — safe ไม่ถูก cache ค้างหลัง DB ฟื้น", () => {
  it("ล้ม 1 ครั้ง (safe) แล้วสำเร็จ → ครั้งถัดไปได้ live ทันที · แล้ว cache live ตามปกติ", async () => {
    h.rpc.mockImplementationOnce(() => Promise.reject(new Error("down"))).mockImplementation(ok);
    expect((await getShowcaseCatalog()).mode).toBe("safe");
    expect(h.store.size).toBe(0); // ฟังก์ชันใน cache throw → ไม่มีอะไรถูกจำ
    expect((await getShowcaseCatalog()).mode).toBe("live");
    expect((await getShowcaseCatalog()).mode).toBe("live");
    expect(h.rpc).toHaveBeenCalledTimes(2);
    expect(h.store.size).toBe(1);
  });
  it("fetchShowcaseCatalogLive เองต้อง reject เมื่อล้ม (ไม่ return safe) ทุกกรณี", async () => {
    h.rpc.mockImplementation(() => Promise.resolve({ data: null, error: { code: "57014" } }));
    await expect(fetchShowcaseCatalogLive("s")).rejects.toMatchObject({ code: "rpc:57014" });
    h.rpc.mockImplementation(() => Promise.resolve({ data: { ...SEED_RAW, designs: [] }, error: null }));
    await expect(fetchShowcaseCatalogLive("s")).rejects.toMatchObject({ code: "invalid_payload" });
    h.rpc.mockImplementation(() => new Promise(() => undefined));
    await expect(fetchShowcaseCatalogLive("s", 5)).rejects.toMatchObject({ code: "timeout" });
  });
});

describe("revalidateShowcaseCatalog (เตรียมไว้ให้ P3)", () => {
  it("เรียก revalidateTag(rb-showcase)", () => {
    revalidateShowcaseCatalog();
    expect(h.revalidateTag).toHaveBeenCalledTimes(1);
    expect(h.revalidateTag).toHaveBeenCalledWith("rb-showcase");
  });
});
