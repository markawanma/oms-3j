// ประวัติ: เวลาไทยไม่พึ่ง TZ เครื่อง (N8) · ประโยคจาก before/after · ฟิลด์ไม่รู้จักไม่ทิ้ง · mapper ผิดรูป = null
import { describe, expect, it } from "vitest";
import { formatAuditEntry, formatThaiDateTimeBkk } from "./admin-audit";
import { mapShowcaseAdmin } from "./admin-map";
import type { ShowcaseAuditEntry } from "./admin-types";

const entry = (over: Partial<ShowcaseAuditEntry>): ShowcaseAuditEntry => ({ id: 1, action: "save", actorLabel: "x", createdAt: "2026-12-03T07:05:00.000000Z", before: null, after: null, ...over });

describe("เวลา", () => {
  it("UTC 07:05 = ไทย 14:05 · ปี พ.ศ. 2 หลัก", () => expect(formatThaiDateTimeBkk("2026-12-03T07:05:00.000000Z")).toBe("3 ธ.ค. 69 14:05"));
  it("ข้ามวัน (UTC 18:30 = ไทย 01:30 วันถัดไป)", () => expect(formatThaiDateTimeBkk("2026-12-31T18:30:00.000000Z")).toBe("1 ม.ค. 70 01:30"));
  it("ไม่ใช่เวลา → —", () => expect(formatThaiDateTimeBkk("nope")).toBe("—"));
});

describe("ประโยค", () => {
  it("ราคา เก่า→ใหม่ + ปิด/เปิด + default + ลำดับ", () => {
    const t = formatAuditEntry(entry({
      before: { bar7: { price_thb: 890, is_enabled: true, sort: 70 }, solitaire: { is_default: true } },
      after: { bar7: { name: "แหวนเตย 7 เม็ด", price_thb: 950, is_enabled: false, sort: 60 }, solitaire: { is_default: false } },
    }));
    expect(t).toContain("ราคา แหวนเตย 7 เม็ด ฿890 → ฿950");
    expect(t).toContain("ปิดแบบ แหวนเตย 7 เม็ด");
    expect(t).toContain("ลำดับ แหวนเตย 7 เม็ด 70 → 60");
    expect(t.join("|")).not.toContain("{");
  });
  it("ฟิลด์ไม่รู้จัก = บอกชื่อฟิลด์ (ไม่ทิ้ง) · ชื่อไม่มี = ใช้ key · seed = ประโยคระบบ", () => {
    expect(formatAuditEntry(entry({ before: { x1: { foo: 1 } }, after: { x1: { foo: 2 } } }))).toEqual(["มีการแก้ฟิลด์ foo ของ x1"]);
    expect(formatAuditEntry(entry({ action: "seed" }))[0]).toContain("ค่าเริ่มต้น");
  });
  it("seed ที่มี before (migration เปลี่ยนชื่อ · 0200) = แสดงเป็นรายการเปลี่ยนชื่อ ไม่ใช่ 'ค่าเริ่มต้นตอนติดตั้ง'", () => {
    const t = formatAuditEntry(entry({ action: "seed", before: { bar7: { name: "แหวนเตย 7 เม็ด", short_name: "เตย 7 เม็ด" } }, after: { bar7: { name: "Scale · แหวนจับเตย 7 เม็ด", short_name: "Scale · เตย 7 เม็ด" } } }));
    expect(t).toEqual(["ชื่อ แหวนเตย 7 เม็ด → Scale · แหวนจับเตย 7 เม็ด", "ชื่อสั้น Scale · แหวนจับเตย 7 เม็ด เตย 7 เม็ด → Scale · เตย 7 เม็ด"]);
  });
  it("ข้อความ HTML ในชื่อ = ข้อความล้วน (React escape ตอน render)", () => {
    const t = formatAuditEntry(entry({ before: { a: { name: "ก", price_thb: 100 } }, after: { a: { name: "<img onerror=x>", price_thb: 200 } } }));
    expect(t).toEqual(["ชื่อ ก → <img onerror=x>", "ราคา <img onerror=x> ฿100 → ฿200"]);
  });
});

describe("mapShowcaseAdmin fail closed", () => {
  const d = { key: "a", name: "n", short_name: "s", size_min: 50, size_max: 60, lead_days: 21, is_enabled: true, is_default: true, sort: 10, updated_at: "t", updated_by: null, price_thb: 890, price_since: "t", price_history: [] };
  const ok = { config_version: 1, as_of: "t", designs: [d], audit: [] };
  it("ปกติ → map ได้ · key นอก whitelist = known:false", () => {
    expect(mapShowcaseAdmin(ok)?.designs[0].known).toBe(false);
    expect(mapShowcaseAdmin({ ...ok, designs: [{ ...d, key: "solitaire" }] })?.designs[0].known).toBe(true);
  });
  it.each([
    ["ราคาสตริง", { ...ok, designs: [{ ...d, price_thb: "890" }] }],
    ["ราคาต่ำกว่าช่วง", { ...ok, designs: [{ ...d, price_thb: 5 }] }],
    ["flag ไม่ใช่ boolean", { ...ok, designs: [{ ...d, is_enabled: 1 }] }],
    ["version ติดลบ", { ...ok, config_version: -1 }],
    ["audit ผิดรูป", { ...ok, audit: [{ id: "x" }] }],
    ["null", null],
  ])("%s → null ทั้งก้อน", (_n, raw) => expect(mapShowcaseAdmin(raw)).toBeNull());
  it("audit before/after: ฟิลด์แปลกถูกตัด เหลือเฉพาะ allowlist", () => {
    const m = mapShowcaseAdmin({ ...ok, audit: [{ id: 1, actor: null, action: "save", created_at: "t", before: { a: { price_thb: 1, secret: "x", updated_by: "u" } }, after: { a: { price_thb: 2, cost: 9 } } }] });
    expect(m?.audit[0].before).toEqual({ a: { price_thb: 1 } });
    expect(m?.audit[0].after).toEqual({ a: { price_thb: 2 } });
    expect(JSON.stringify(m)).not.toMatch(/secret|updated_by|cost/);
  });
  it("ไม่ spread — field แปลกจาก DB ไม่หลุดออกไป", () => {
    const m = mapShowcaseAdmin({ ...ok, designs: [{ ...d, secret: "x" }] });
    expect(JSON.stringify(m)).not.toContain("secret");
    expect(JSON.stringify(m)).not.toContain("updated_by");
  });
});
