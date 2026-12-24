// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { OemRequestDetail, OemRequestItem } from "@/lib/oem-estimate/admin-types";
import { OemRequestBanner } from "./OemRequestBanner";

afterEach(cleanup);
const item: OemRequestItem = { kind: "แหวน", metal: "silver", qty: 3, weightG: 2, polish: "เรียบ", plating: null, gemTier: null, gemCount: 0, hasGems: true, estimateThb: 30, unitPriceThb: 10 };
const ui = (items: OemRequestItem[], shownTotal: number | null) =>
  render(<OemRequestBanner request={{ id: "r", name: "ก", status: "new", shownTotal, items, detail: null, priceNote: "1:below_floor_exact,2:error:22023", deleting: false } as unknown as OemRequestDetail} />);
const warnings = () => screen.queryAllByRole("alert").map((e) => e.textContent ?? "");

describe("OemRequestBanner หมายเหตุราคา", () => {
  it("priceNote เป็นภาษาไทย ไม่โชว์รหัสดิบ · มีรายการเติมราคา = เตือนเรื่อง margin", () => {
    ui([{ ...item, hasGems: false }], 30);
    expect(screen.getByText(/แบบที่ 1: แสดงราคาแล้ว แต่สเปกจริงต่ำกว่า/)).toBeTruthy();
    expect(screen.getByText("แบบที่ 2: ระบบคิดราคาขัดข้อง")).toBeTruthy();
    expect(screen.queryByText(/below_floor|22023/)).toBeNull();
    expect(screen.getByText("margin ของรายการที่เติมราคาเว็บยังไม่หักต้นทุนค่าแบบ")).toBeTruthy();
  });
});

describe("OemRequestBanner คำเตือนงานมีพลอย", () => {
  it("มียอดรวม = เตือนด้วยยอดรวม", () => {
    ui([item], 30);
    expect(warnings()).toHaveLength(1);
    expect(warnings()[0]).toMatch(/ราคาใบต้องไม่ต่ำกว่า .*30.* ซึ่งยังไม่รวมพลอย/);
  });
  it("ไม่มียอดรวม = เตือนรายแบบ", () => {
    ui([item, { ...item, estimateThb: null }], null);
    expect(warnings()).toHaveLength(1);
    expect(warnings()[0]).toContain("ของแบบที่ 1");
  });
  it("ไม่มีพลอย = ไม่เตือน", () => {
    ui([{ ...item, hasGems: false }], 30);
    expect(warnings()).toEqual([]);
  });
});
