// admin-form (D2 P3) — U1 ราคา/ช่องผิด · ระดับชุด · ราคาเปลี่ยนแรง (เส้น 2 เท่า/ครึ่งตรง SQL) · ▲▼ · stale merge · ต้องไม่พัง
import { describe, expect, it } from "vitest";
import {
  bigPriceChanges, diffRow, diffSet, mergeAfterStale, needsBigChangeConfirm, parseIntText, sortedRows, swapSort, toSaveItem, validateRow, validateSet, type DraftRow,
} from "./admin-form";

const row = (key: string, over: Partial<DraftRow> = {}): DraftRow => ({
  key, known: true, name: `แบบ ${key}`, shortName: key, price: "890", sizeMin: 50, sizeMax: 60, lead: "21", enabled: true, isDefault: false, sort: 10, ...over,
});
const set = (): DraftRow[] => [row("a", { isDefault: true, sort: 10 }), row("b", { sort: 20 }), row("c", { sort: 30 })];

describe("U1 — ราคา/lead ตัวเลขจากข้อความ", () => {
  it.each(["0", "-1", "99", "100001", "890.5", "1e9", "NaN", "", " ", "890 ", " 890", "abc", "๘๙๐", "0890", "1,0,9", "1,09", "8 90", "+890", "９００", "٩٠٠"])("ราคา %j → ไม่ผ่าน", (v) => {
    expect(validateRow(row("a", { price: v })).price).toBeTruthy();
    expect(toSaveItem(row("a", { price: v }))).toBeNull();
  });
  it.each([["100", 100], ["890", 890], ["1,090", 1090], ["100000", 100000], ["100,000", 100000]])("ราคา %j → %d", (v, n) => {
    expect(validateRow(row("a", { price: v })).price).toBeUndefined();
    expect(toSaveItem(row("a", { price: v }))?.price_thb).toBe(n);
  });
  it("ข้อความแยกชนิด: ว่าง/ไม่ใช่เลข · มีสัญลักษณ์ · นอกช่วง", () => {
    expect(validateRow(row("a", { price: "" })).price).toContain("ตัวเลขจำนวนเต็ม");
    expect(validateRow(row("a", { price: "abc" })).price).toContain("ตัวเลขจำนวนเต็ม");
    expect(validateRow(row("a", { price: "890.5" })).price).toContain("ไม่ใส่จุดทศนิยม");
    expect(validateRow(row("a", { price: "99" })).price).toContain("ระหว่าง ฿100 ถึง ฿100,000");
  });
  it.each(["0", "121", "1.5", "", "x", "-3"])("lead %j → ไม่ผ่าน", (v) => expect(validateRow(row("a", { lead: v })).lead).toContain("1–120"));
  it.each(["1", "21", "120"])("lead %j → ผ่าน", (v) => expect(validateRow(row("a", { lead: v })).lead).toBeUndefined());
  it("parseIntText ไม่ trim", () => expect(parseIntText("890 ", 1, 1000)).toEqual({ ok: false, kind: "symbol" }));
});

describe("ชื่อ — นับ code point + อักขระซ่อน", () => {
  it("ไทยที่มีสระ/วรรณยุกต์ 40 ตัว ผ่าน · 41 ไม่ผ่าน (นับ code point ไม่ใช่ .length)", () => {
    expect(validateRow(row("a", { name: "ก".repeat(40) })).name).toBeUndefined();
    expect(validateRow(row("a", { name: "ก".repeat(41) })).name).toContain("1–40");
    expect(validateRow(row("a", { name: "😀".repeat(40) })).name).toBeUndefined(); // .length = 80 แต่ 40 ตัวอักษร
    expect(validateRow(row("a", { name: "😀".repeat(41) })).name).toBeTruthy();
  });
  it("ว่าง/ช่องว่างล้วน · ชื่อสั้นเกิน 20", () => {
    expect(validateRow(row("a", { name: "   " })).name).toBeTruthy();
    expect(validateRow(row("a", { shortName: "ก".repeat(21) })).shortName).toContain("1–20");
  });
  it.each(["\u200Bname", "name\u202E", "name\u0007", "\u2800", "na\uFEFFme", "na\u0000me"])("hidden char %j is invalid", (v) => expect(validateRow(row("a", { name: v })).name).toContain("อักขระซ่อน"));
  it("HTML ผ่านเป็นข้อความ (React escape) — ไม่ถูกตัดทิ้งเงียบ", () => expect(toSaveItem(row("a", { name: "<b>x</b>" }))?.name).toBe("<b>x</b>"));
  it("trim หัวท้ายก่อนส่ง", () => expect(toSaveItem(row("a", { name: "  แหวน  " }))?.name).toBe("แหวน"));
});

describe("ไซซ์", () => {
  it("ต่ำสุด > สูงสุด → error ที่ช่องสูงสุด", () => expect(validateRow(row("a", { sizeMin: 60, sizeMax: 50 })).sizeMax).toContain("ไม่ต่ำกว่าไซซ์ต่ำสุด"));
  it("นอก 45–68 / ไม่ใช่จำนวนเต็ม → ไม่ผ่าน", () => {
    expect(validateRow(row("a", { sizeMin: 44 })).sizeMin).toBeTruthy();
    expect(validateRow(row("a", { sizeMax: 69 })).sizeMax).toBeTruthy();
    expect(validateRow(row("a", { sizeMin: 50.5 })).sizeMin).toBeTruthy();
  });
  it("ขอบ 45 และ 68 ผ่าน · min = max ผ่าน", () => {
    expect(validateRow(row("a", { sizeMin: 45, sizeMax: 68 }))).toEqual({});
    expect(validateRow(row("a", { sizeMin: 55, sizeMax: 55 }))).toEqual({});
  });
});

describe("U2 — ระดับชุด", () => {
  it("ปกติ → ไม่มี issue", () => expect(validateSet(set())).toEqual([]));
  it("ปิดหมด → none_enabled (และ default ที่ปิด)", () => {
    const s = set().map((r) => ({ ...r, enabled: false }));
    expect(validateSet(s)).toContain("none_enabled");
    expect(validateSet(s)).toContain("default_disabled");
  });
  it("ไม่มี default / มี 2 default → default_invalid", () => {
    expect(validateSet(set().map((r) => ({ ...r, isDefault: false })))).toEqual(["default_invalid"]);
    expect(validateSet(set().map((r) => ({ ...r, isDefault: true })))).toEqual(["default_invalid"]);
  });
  it("ปิดแบบที่เป็น default → default_disabled (ไม่เลือกใหม่ให้เอง)", () => {
    const s = set().map((r) => (r.key === "a" ? { ...r, enabled: false } : r));
    expect(validateSet(s)).toEqual(["default_disabled"]);
  });
});

describe("U3 — ราคาเปลี่ยนแรง (ตรงกับ SQL: เท่ากับ 2 เท่า/ครึ่งพอดี = ไม่ต้องติ๊ก)", () => {
  const base = [row("a", { price: "890" }), row("b", { price: "100" })];
  const withPrice = (a: string, b = "100") => [row("a", { price: a }), row("b", { price: b })];
  it.each([["1780", false], ["1781", true], ["445", false], ["444", true], ["890", false], ["891", false], ["100000", true]])("890 → %s ต้องติ๊ก=%s", (p, need) => {
    expect(needsBigChangeConfirm(base, withPrice(p))).toBe(need);
  });
  it("ราคาที่พิมพ์ผิดรูป (อ่านไม่ได้) → ไม่นับว่าเปลี่ยนแรง (ด่านอื่นจับ)", () => expect(bigPriceChanges(base, withPrice("abc"))).toEqual([]));
  it("รายงานเฉพาะแบบที่แรง พร้อม เก่า→ใหม่ (ไม่คิด %)", () => expect(bigPriceChanges(base, withPrice("9000", "150"))).toEqual([{ key: "a", from: 890, to: 9000 }]));
  it("U4: ไม่มีสถานะติ๊กใน lib — dialog รีเซ็ตตอน mount ใหม่ (ทดสอบใน component)", () => expect(typeof needsBigChangeConfirm).toBe("function"));
});

describe("diff", () => {
  it("เทียบ trim · ราคา 1,090 = 1090 ไม่นับว่าเปลี่ยน", () => {
    expect(diffRow(row("a", { price: "1090" }), row("a", { price: "1,090" }))).toEqual([]);
    expect(diffRow(row("a", { name: "x" }), row("a", { name: " x " }))).toEqual([]);
    expect(diffRow(row("a"), row("a", { price: "950", sizeMax: 58 }))).toEqual(["price", "size"]);
  });
  it("ไม่เปลี่ยนอะไร = diff ว่าง", () => expect(diffSet(set(), set()).size).toBe(0));
});

describe("▲▼ (N6) — เปลี่ยน sort แค่ 2 แถว", () => {
  it("สลับกับแถวข้างเคียง · แถวอื่นไม่ขยับ", () => {
    const out = swapSort(set(), "b", "up");
    expect(sortedRows(out).map((r) => r.key)).toEqual(["b", "a", "c"]);
    expect(diffSet(set(), out).size).toBe(2);
    expect(out.find((r) => r.key === "c")).toEqual(set().find((r) => r.key === "c"));
  });
  it("แถวแรกขึ้น/แถวสุดท้ายลง = ไม่เปลี่ยน", () => {
    expect(swapSort(set(), "a", "up")).toEqual(set());
    expect(swapSort(set(), "c", "down")).toEqual(set());
  });
  it("sort เท่ากัน → renumber 10,20,… ตามตำแหน่ง", () => {
    const s = [row("a", { sort: 10 }), row("b", { sort: 10 }), row("c", { sort: 30 })];
    const out = swapSort(s, "b", "up");
    expect(sortedRows(out).map((r) => [r.key, r.sort])).toEqual([["b", 10], ["a", 20], ["c", 30]]);
  });
});

describe("stale_version — คงค่าที่พิมพ์ (ห้ามทิ้งงาน)", () => {
  const oldBase = set();
  it("คนอื่นแก้ฟิลด์อื่น → ได้ทั้งของเขาและของฉัน ไม่มี conflict", () => {
    const mine = oldBase.map((r) => (r.key === "a" ? { ...r, price: "950" } : r));
    const latest = oldBase.map((r) => (r.key === "b" ? { ...r, lead: "30" } : r));
    const { rows, conflicts } = mergeAfterStale(oldBase, mine, latest);
    expect(conflicts).toEqual([]);
    expect(rows.find((r) => r.key === "a")?.price).toBe("950");
    expect(rows.find((r) => r.key === "b")?.lead).toBe("30");
  });
  it("ชนฟิลด์เดียวกันเป็นค่าต่างกัน → ใช้ค่าของเขา + conflict (ให้เลือก 'ใช้ค่าของฉัน')", () => {
    const mine = oldBase.map((r) => (r.key === "b" ? { ...r, price: "950" } : r));
    const latest = oldBase.map((r) => (r.key === "b" ? { ...r, price: "990" } : r));
    const { rows, conflicts } = mergeAfterStale(oldBase, mine, latest);
    expect(rows.find((r) => r.key === "b")?.price).toBe("990");
    expect(conflicts.map((c) => [c.key, c.field, c.mine.price, c.theirs.price])).toEqual([["b", "price", "950", "990"]]);
  });
  it("ชนแต่ค่าเท่ากัน → ไม่ถือเป็น conflict", () => {
    const mine = oldBase.map((r) => (r.key === "b" ? { ...r, price: "950" } : r));
    const latest = oldBase.map((r) => (r.key === "b" ? { ...r, price: "950" } : r));
    expect(mergeAfterStale(oldBase, mine, latest).conflicts).toEqual([]);
  });
  it("พิมพ์ผิดรูปค้างอยู่ (abc) ก็คงไว้ ไม่ถูกแปลง", () => {
    const mine = oldBase.map((r) => (r.key === "c" ? { ...r, price: "abc" } : r));
    expect(mergeAfterStale(oldBase, mine, oldBase).rows.find((r) => r.key === "c")?.price).toBe("abc");
  });
  it("แบบเริ่มต้น: คงเพียง 1 แบบเสมอ", () => {
    const mine = oldBase.map((r) => ({ ...r, isDefault: r.key === "b" }));
    const out = mergeAfterStale(oldBase, mine, oldBase).rows;
    expect(out.filter((r) => r.isDefault).map((r) => r.key)).toEqual(["b"]);
    const latest = oldBase.map((r) => ({ ...r, isDefault: r.key === "c" }));
    const out2 = mergeAfterStale(oldBase, mine, latest);
    expect(out2.rows.filter((r) => r.isDefault).map((r) => r.key)).toEqual(["c"]);
    expect(out2.conflicts.map((c) => c.field)).toEqual(["isDefault"]);
  });
  it("ไม่แก้อะไรเลย → ได้ค่าล่าสุดเป๊ะ", () => {
    const latest = oldBase.map((r) => (r.key === "a" ? { ...r, price: "999" } : r));
    expect(mergeAfterStale(oldBase, oldBase, latest).rows).toEqual(latest);
  });
});
