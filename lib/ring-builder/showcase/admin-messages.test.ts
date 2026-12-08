// hint ของ 0197 → ข้อความไทยครบทุกตัว (อ่านไฟล์ migration จริง — เพิ่ม hint ใหม่แล้วลืมแปล = แดงที่นี่) + ค่า seed ที่ยังไม่ยืนยันตรงกับ seed ใน SQL
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SHOWCASE_ERROR_MESSAGES, SHOWCASE_RELOAD, SHOWCASE_RELOAD_CODES, SHOWCASE_UNKNOWN_OUTCOME, showcaseErrorText } from "../admin-ui";
import { SHOWCASE_UNCONFIRMED_SEED, hasTemporaryName } from "./admin-unconfirmed";
import { SAFE_DESIGN_DEFAULTS, SHOWCASE_DESIGN_IDS } from "./designs";

const SQL = readFileSync(join(process.cwd(), "supabase/migrations/0197_ring_showcase_admin.sql"), "utf8");
const THAI = /[\u0E00-\u0E7F]/;

describe("hint ทุกตัวใน 0197 มีข้อความไทย", () => {
  const hints = [...new Set([...SQL.matchAll(/hint\s*=\s*'([a-z_0-9]+)'/g)].map((m) => m[1]))];
  it("พบ hint จาก SQL (กันเทสต์ว่าง)", () => expect(hints.length).toBeGreaterThanOrEqual(20));
  it.each(hints)("hint %s", (h) => {
    // no_delete/immutable ยกจาก trigger (ไม่ผ่านฟอร์ม) — ใช้ข้อความกลางได้ แต่ต้องไม่ว่าง
    const t = showcaseErrorText(h);
    expect(t).toMatch(THAI);
    expect(t).not.toMatch(/[a-z]+_[a-z]+/); // ไม่โชว์ชื่อ hint ดิบ
  });
  it("ทุกค่าในตารางเป็นไทย + ไม่มีข้อความว่าง", () => {
    for (const [k, v] of Object.entries(SHOWCASE_ERROR_MESSAGES)) expect(v, k).toMatch(THAI);
  });
  it("size_invalid ของ showcase = ไซซ์แหวน 45–68 (ไม่ใช่ขนาดพลอย มม. ของ 0196)", () => expect(showcaseErrorText("size_invalid")).toContain("45–68"));
  it("ไม่รู้จัก → ข้อความกลาง ไม่ echo", () => {
    expect(showcaseErrorText("zzz_unknown")).toMatch(THAI);
    expect(showcaseErrorText("zzz_unknown")).not.toContain("zzz");
    expect(showcaseErrorText(null)).toMatch(THAI);
  });
  it("ไม่แน่ใจผล: บอกให้โหลดมาตรวจและห้ามบันทึกซ้ำ", () => expect(SHOWCASE_UNKNOWN_OUTCOME).toMatch(/โหลดค่าล่าสุด.*อย่าบันทึกซ้ำ/));
});

describe("รายการ hint ที่ต้องโหลดใหม่ (แหล่งเดียว)", () => {
  it("ทุก hint ที่ map เป็นข้อความ reload อยู่ในรายการ · ทุกรหัสในรายการมีข้อความ", () => {
    for (const [k, v] of Object.entries(SHOWCASE_ERROR_MESSAGES)) if (v === SHOWCASE_RELOAD) expect(SHOWCASE_RELOAD_CODES.has(k), k).toBe(true);
    for (const k of SHOWCASE_RELOAD_CODES) expect(Object.hasOwn(SHOWCASE_ERROR_MESSAGES, k), k).toBe(true);
  });
  it("hint ที่ผู้ใช้แก้เองได้ ไม่อยู่ในรายการ", () => {
    for (const k of ["price_invalid", "name_invalid", "stale_version", "big_change_unconfirmed", "none_enabled"]) expect(SHOWCASE_RELOAD_CODES.has(k), k).toBe(false);
  });
});

describe("ชื่อชั่วคราวจาก seed (ไม่เดา)", () => {
  const seedNames = Object.fromEntries([...SQL.matchAll(/\{"key":"([a-z0-9]+)","name":"([^"]+)"/g)].map((m) => [m[1], m[2]]));
  it("ครบ 7 แบบ ยกเว้นเม็ดเดี่ยว (เจ้าของตั้งแล้ว) · ชื่อตรง seed ใน SQL ทุกตัวอักษร", () => {
    expect(Object.keys(SHOWCASE_UNCONFIRMED_SEED).sort()).toEqual(SHOWCASE_DESIGN_IDS.filter((i) => i !== "solitaire").sort());
    for (const [k, v] of Object.entries(SHOWCASE_UNCONFIRMED_SEED)) expect(v.name, k).toBe(seedNames[k]);
  });
  it("ป้ายหายเมื่อชื่อใน DB ถูกแก้ · เม็ดเดี่ยวไม่มีป้าย · key แปลก/prototype ไม่ throw", () => {
    expect(hasTemporaryName("bypass2", seedNames.bypass2)).toBe(true);
    expect(hasTemporaryName("bypass2", `${seedNames.bypass2} `)).toBe(false);
    expect(hasTemporaryName("solitaire", seedNames.solitaire)).toBe(false);
    expect(hasTemporaryName("constructor", "x")).toBe(false);
    // หลัง 0200: ชื่อจริง (= ค่าโหมดปลอดภัยในโค้ด) ทุกแบบ ไม่มีป้าย
    for (const id of SHOWCASE_DESIGN_IDS) expect(hasTemporaryName(id, SAFE_DESIGN_DEFAULTS[id].name), id).toBe(false);
  });
});
