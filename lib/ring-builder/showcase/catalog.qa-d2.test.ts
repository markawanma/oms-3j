// QA D2 P2 (R2-D2) — ด่านที่ test เดิมยังไม่ล็อก: fixture = seed ใน migration 0197 ทุกค่า · mapper รับชนิดข้อมูลแปลกจาก RPC แล้วต้องทิ้งแถว (ไม่ปัดเศษ/ไม่แปลงชนิด)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SEED_RAW } from "../testing/catalog.fixture";
import { catalogPriceThb, mapShowcaseCatalog, safeCatalog } from "./catalog";

describe("fixture SEED_RAW = seed ใน 0197_ring_showcase_admin.sql ทุกค่า (ลำดับ · ชื่อ · ราคา · ไซซ์ · lead · default)", () => {
  const sql = readFileSync(join(process.cwd(), "supabase/migrations/0197_ring_showcase_admin.sql"), "utf8");
  const m = /v_seed constant jsonb := \$json\$([\s\S]*?)\$json\$::jsonb/.exec(sql);
  it("parse seed ได้ 8 แถว", () => {
    expect(m).not.toBeNull();
    expect(JSON.parse(m![1])).toHaveLength(8);
  });
  it("ทุกแถวตรง fixture และ sort ตามลำดับเดียวกับที่ RPC เรียง (sort แล้ว key)", () => {
    const seed = JSON.parse(m![1]) as Record<string, unknown>[];
    const sorted = [...seed].sort((a, b) => (a.sort as number) - (b.sort as number));
    expect(sorted.map((s) => s.key)).toEqual(SEED_RAW.designs.map((d) => d.key));
    for (const s of sorted) {
      const f = SEED_RAW.designs.find((d) => d.key === s.key)!;
      expect({ name: f.name, short_name: f.short_name, price_thb: f.price_thb, size_min: f.size_min, size_max: f.size_max, lead_days: f.lead_days }, String(s.key)).toEqual({
        name: s.name,
        short_name: s.short_name,
        price_thb: s.price_thb,
        size_min: s.size_min,
        size_max: s.size_max,
        lead_days: s.lead_days,
      });
      expect(s.is_enabled, String(s.key)).toBe(true);
    }
    expect(seed.filter((s) => s.is_default).map((s) => s.key)).toEqual([SEED_RAW.default_key]);
  });
});

describe("mapper — ชนิด/ค่าแปลกจาก RPC ทิ้งแถว ไม่แปลงให้", () => {
  const row = SEED_RAW.designs[1];
  const one = (patch: Record<string, unknown>) => mapShowcaseCatalog({ ...SEED_RAW, designs: [{ ...row, ...patch }, SEED_RAW.designs[0]] });
  const BAD: [string, unknown][] = [
    ["price_thb", 890.5], ["price_thb", "890"], ["price_thb", Number.NaN], ["price_thb", Infinity], ["price_thb", -890], ["price_thb", 0], ["price_thb", 99], ["price_thb", 100001], ["price_thb", null], ["price_thb", true], ["price_thb", [890]],
    ["lead_days", 0], ["lead_days", 121], ["lead_days", 21.5], ["lead_days", "21"], ["lead_days", null],
    ["size_min", 61], ["size_max", 49], ["size_min", 55.5], ["size_min", "55"],
    ["name", ""], ["name", "   "], ["name", "x".repeat(41)], ["name", 5], ["name", "a\nb"], ["short_name", "y".repeat(21)],
    ["key", "BYPASS2"], ["key", "__proto__"], ["key", "constructor"], ["key", "toString"],
  ];
  it.each(BAD)("%s = %j → ทิ้งแถว bypass2 (เหลือแค่ solitaire)", (field, value) => {
    const c = one({ [field]: value });
    expect(c?.designs.map((d) => d.id)).toEqual(["solitaire"]);
  });
  it("ชื่อไทย + emoji ยาวพอดีขอบ (40 code point) ผ่าน · 41 ไม่ผ่าน (นับ code point ไม่ใช่ UTF-16)", () => {
    expect(one({ name: "แ".repeat(39) + "💎" })?.designs.map((d) => d.id)).toEqual(["bypass2", "solitaire"]);
    expect(one({ name: "แ".repeat(40) + "💎" })?.designs.map((d) => d.id)).toEqual(["solitaire"]);
  });
  it("raw ไม่ใช่ object / designs ไม่ใช่ array / as_of หาย / as_of ยาวเกิน = null (ผู้เรียกตก safe)", () => {
    for (const bad of [null, undefined, 5, "x", [], {}, { as_of: "t" }, { designs: [] }, { as_of: 1, designs: [row] }, { as_of: "x".repeat(41), designs: [row] }, { as_of: "t", designs: {} }]) {
      expect(mapShowcaseCatalog(bad), JSON.stringify(bad)).toBeNull();
    }
  });
  it("ทุกแถวเสีย = null · key ซ้ำเก็บแถวแรก (ราคาแถวหลังไม่ทับ)", () => {
    expect(mapShowcaseCatalog({ ...SEED_RAW, designs: [{ ...row, price_thb: -1 }] })).toBeNull();
    const dup = mapShowcaseCatalog({ ...SEED_RAW, designs: [row, { ...row, price_thb: 100 }] });
    expect(dup?.designs).toHaveLength(1);
    expect(catalogPriceThb(dup!, "bypass2")).toBe(890);
  });
  it("default_key ที่ไม่อยู่ในรายการ / ไม่ใช่ string / เป็นแบบที่ปิด → แบบแรก", () => {
    for (const dk of ["small7", "constructor", null, 5, undefined, ["solitaire"]]) {
      const c = mapShowcaseCatalog({ ...SEED_RAW, default_key: dk, designs: [row] });
      expect(c?.defaultId, String(dk)).toBe("bypass2");
    }
  });
  it("safe catalog serialize แล้วไม่มีตัวเลขบาท/วัน และ priceThb/leadDays เป็น null ทุกแบบ", () => {
    const s = safeCatalog();
    expect(s.designs.every((d) => d.priceThb === null && d.leadDays === null)).toBe(true);
    expect(JSON.stringify(s)).not.toMatch(/\d+\s*บาท|\d+\s*วัน|"(priceThb|leadDays)":\d/);
  });
});
