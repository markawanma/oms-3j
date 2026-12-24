import { describe, expect, it } from "vitest";
import { parseClientKey, parsePriceBody, parseSubmitPayload } from "./schema";

const item = { kind: "แหวน", metal: "silver", qty: 50, weightG: 4.5, polish: "ปานกลาง", plating: null, gemTier: null, gemCount: 0, hasGems: false };
const contact = { name: "ทดสอบ", phone: "000-000-0000" };
const price = (patch: Record<string, unknown>) => parsePriceBody({ items: [{ ...item, ...patch }] });
const submit = (patch: Record<string, unknown>) => parseSubmitPayload({ ...contact, items: [item], ...patch });

describe("parsePriceBody", () => {
  it.each([
    {}, { weightG: 0.1 }, { weightG: 500 }, { weightG: 1.15 }, { weightG: null }, { qty: 1 }, { qty: 10000 },
    { metal: "brass", plating: "ทอง" }, { hasGems: true },
  ])("รับ %o", (patch) => expect(price(patch)).not.toBeNull());

  it.each([
    { metal: "gold" }, { metal: "silver999" }, { metal: "product" },
    { productId: "x" }, { marginPct: 0 }, { margin_pct: 0 }, { asOfDate: "2020-01-01" }, { override: 1 },
    { qty: 0 }, { qty: -1 }, { qty: 1.5 }, { qty: 10001 }, { qty: "10" }, { qty: NaN }, { qty: Infinity }, { qty: 1e300 }, { qty: null },
    { weightG: 0 }, { weightG: -1 }, { weightG: 0.09 }, { weightG: 500.01 }, { weightG: 1.234 }, { weightG: "5" }, { weightG: "" },
    { weightG: "null" }, { weightG: NaN }, { weightG: Infinity }, { weightG: undefined }, { weightG: false },
    { gemCount: 1 }, { gemCount: -1 }, { gemCount: "0" }, { gemTier: "เล็ก" }, { gemTier: "เล็ก", gemCount: 3 }, { hasGems: undefined }, { hasGems: null }, { hasGems: "true" }, { hasGems: 1 },
    { kind: "เข็มกลัด" }, { polish: null }, { plating: "เงิน" },
  ])("ปฏิเสธ %o", (patch) => expect(price(patch)).toBeNull());

  it("ต่างหู: เพดาน 5,000 คู่ · ประเภทอื่น 10,000", () => {
    expect(price({ kind: "ต่างหู", qty: 5000 })?.[0].qty).toBe(5000);
    expect(price({ kind: "ต่างหู", qty: 5001 })).toBeNull();
    expect(price({ qty: 5001 })).not.toBeNull();
  });

  it("จำนวนแบบ 1-5 และห้าม key เกินชั้นนอก", () => {
    expect(parsePriceBody({ items: Array(5).fill(item) })).toHaveLength(5);
    expect(parsePriceBody({ items: Array(6).fill(item) })).toBeNull();
    expect(parsePriceBody({ items: [] })).toBeNull();
    expect(parsePriceBody({ items: [item], marginPct: 0 })).toBeNull();
    for (const bad of [null, [], "x", { items: "x" }, { items: [null] }]) expect(parsePriceBody(bad)).toBeNull();
  });

  it("1e400 ใน JSON กลายเป็น Infinity แล้วถูกปฏิเสธ", () => {
    expect(parsePriceBody(JSON.parse(JSON.stringify({ items: [item] }).replace('"qty":50', '"qty":1e400')))).toBeNull();
  });
});

describe("parseSubmitPayload", () => {
  it("trim และค่าว่าง = null · detail ขึ้นบรรทัดใหม่ได้", () => {
    expect(submit({ name: "  ก  ", lineId: "", email: "", detail: "a\nb" })?.contact).toEqual({ name: "ก", phone: "000-000-0000", lineId: null, email: null, detail: "a\nb" });
    expect(submit({ phone: null, lineId: "abc.d" })).not.toBeNull();
    expect(submit({ detail: "ก".repeat(500) })).not.toBeNull();
  });
  it.each([
    { name: "" }, { name: null }, { name: "a\nb" }, { name: "a\u200bb" }, { name: "ก".repeat(81) }, { name: 1 }, { name: "\ud800" },
    { phone: null }, { phone: "abc" }, { lineId: "a b" }, { email: "x" }, { email: "a@b.co,c@d.co" },
    { detail: "ก".repeat(501) }, { detail: "a\u0000b" }, { shownTotal: 1 }, { totalThb: 1 },
  ])("ปฏิเสธ %o", (patch) => expect(submit(patch)).toBeNull());

  it("clientKey ต้องเป็น uuid", () => {
    expect(parseClientKey("3F2504E0-4F89-41D3-9A0C-0305E82C3301")).toBe("3f2504e0-4f89-41d3-9a0c-0305e82c3301");
    for (const bad of [null, "", "x", 1]) expect(parseClientKey(bad)).toBeNull();
  });
});
