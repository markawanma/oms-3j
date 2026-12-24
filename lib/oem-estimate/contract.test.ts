// QA: สัญญา field ฟอร์มลูกค้า -> API -> RPC (0204) -> หน้าคิดราคา (?request=)
// ฝั่ง DB อ่านจากตัวไฟล์ migration จริง เพื่อให้ชื่อ field ที่เปลี่ยนฝั่งเดียวทำเทสต์ล้ม · ตัวเลขทุกตัวเป็นค่าปลอม
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OEM_ITEM_KIND_OPTIONS, OEM_PLATING_OPTIONS, OEM_POLISH_TIER_OPTIONS } from "@/lib/oem/display";
import { jobFormFromRequest } from "@/lib/oem/requestPrefill";
import { buildJobInput } from "@/lib/oem/quoteForm";
import type { OemPriceCalcInput } from "@/lib/oem/types";
import type { OemRequestItem } from "./admin-types";
import { createDesign, validateContact, validateDesigns, type DesignForm } from "./form";
import { KINDS, PLATINGS, POLISHES, parsePriceBody, parseSubmitPayload } from "./schema";

const sql = readFileSync("supabase/migrations/0204_oem_web_estimate.sql", "utf8");
const quoted = (s: string) => [...s.matchAll(/'([^']+)'/g)].map((m) => m[1]);

const design = (patch: Partial<DesignForm>): DesignForm => ({
  ...createDesign(1, "silver"),
  kind: "แหวน",
  qty: "100",
  weight: "5",
  ...patch,
});

const cases: [string, Partial<DesignForm>][] = [
  ["ปกติ", {}],
  ["ต่างหูเป็นคู่", { kind: "ต่างหู", qty: "25" }],
  ["มีพลอย", { hasGems: true }],
  ["ไม่ทราบน้ำหนัก", { unknownWeight: true, weight: "" }],
  ["ทองเหลือง + ชุบ", { metal: "brass", plating: "พิงค์โกลด์" }],
];

describe("ฟอร์ม -> API", () => {
  const contact = validateContact({ name: "ทดสอบ 💍", phone: "", lineId: "tester", email: "", detail: "a\nb" }).contact!;

  it.each(cases)("%s: payload ที่ฟอร์มสร้างผ่าน schema ของทั้ง 2 route โดยค่าไม่เปลี่ยน", (_n, patch) => {
    const { items } = validateDesigns([design(patch)]);
    const wire = JSON.parse(JSON.stringify(items));
    expect(parsePriceBody({ items: wire })).toEqual(items);
    expect(parseSubmitPayload({ ...contact, items: wire })).toEqual({ contact, items });
  });
});

describe("API <-> DB (0204)", () => {
  const item = validateDesigns([design({})]).items![0];

  it("key ของ item ตรงกับ whitelist ใน oem_web_price_items", () => {
    const block = /where k not in \(([^)]*)\)\) then\s+return c_invalid/.exec(sql)![1];
    expect(Object.keys(item).sort()).toEqual(quoted(block).sort());
  });

  it("key ของ contact ตรงกับ whitelist ใน oem_web_request_submit", () => {
    const block = /c\.key not in \(([^)]*)\)/.exec(sql)![1];
    const c = validateContact({ name: "a", phone: "0000000000", lineId: "", email: "", detail: "" }).contact!;
    expect(Object.keys(c).sort()).toEqual(quoted(block).sort());
  });

  it("enum ฝั่ง TS = ฝั่ง SQL และมีตัวเลือกในหน้าคิดราคาครบ", () => {
    expect(quoted(/'kind'\) not in \(([^)]*)\)/.exec(sql)![1])).toEqual([...KINDS]);
    expect(quoted(/v_plating not in \(([^)]*)\)/.exec(sql)![1])).toEqual([...PLATINGS]);
    expect(quoted(/'polish'\) not in \(([^)]*)\)/.exec(sql)![1])).toEqual([...POLISHES]);
    for (const k of KINDS) expect(OEM_ITEM_KIND_OPTIONS).toContain(k);
    for (const p of PLATINGS) expect(OEM_PLATING_OPTIONS).toContain(p);
    for (const p of POLISHES) expect(OEM_POLISH_TIER_OPTIONS).toContain(p);
  });

  it("oem_web_calc_input คืน key ที่ getOemRequestPrefill อ่านครบ", () => {
    const fn = /oem_web_calc_input\(p_item jsonb\)[\s\S]*?\$f\$;/.exec(sql)![0];
    const keys = [...fn.matchAll(/\n\s+'([a-z_]+)', /g)].map((m) => m[1]);
    const actions = readFileSync("lib/actions/oem-requests.ts", "utf8");
    const prefill = actions.slice(actions.indexOf("function getOemRequestPrefill"), actions.indexOf("function getOemWebSetting"));
    const read = [...prefill.matchAll(/\bd\.([a-z_]+)\b/g)].map((m) => m[1]);
    expect(read.sort()).toEqual(keys.sort());
  });

  it("key ที่บันทึกลงแถว (estimateThb/unitPriceThb) ตรงกับที่หลังบ้านอ่าน", () => {
    expect(sql).toContain("jsonb_build_object('estimateThb'");
    expect(sql).toContain("'unitPriceThb'");
  });
});

describe("คำขอ -> หน้าคิดราคา", () => {
  const stored: OemRequestItem = { ...validateDesigns([design({ plating: "ทอง" })]).items![0], estimateThb: 1000, unitPriceThb: 10 };
  const calc: OemPriceCalcInput = { metal: "silver", itemKind: "แหวน", qty: 100, weightG: 5, polishTier: "ปานกลาง", platingType: "ทอง", gemTier: null, gemCount: 0 };

  it("งานชุบ: input ที่ส่งเข้า engine ครบ และ purity = 0.925 (ค่าเดียวกับ default ที่ DB ใช้ตอนคิดราคาเว็บ)", () => {
    expect(buildJobInput(jobFormFromRequest(calc, stored, 30))).toMatchObject({
      metal: "silver",
      itemKind: "แหวน",
      qty: 100,
      weightG: 5,
      polishTier: "ปานกลาง",
      platingType: "ทอง",
      purity: 0.925,
      marginPct: 0.3,
      isNewDesign: false,
      unitPriceOverrideThb: 10,
    });
  });
});
