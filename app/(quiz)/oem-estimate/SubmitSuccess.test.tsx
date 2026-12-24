// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { lineSummary, SubmitSuccess } from "./_components/SubmitSuccess";

afterEach(cleanup);
const ui = (totalThb: number | null) => render(<SubmitSuccess name="ก" items={[]} photoUrls={[]} photosMissing={0} totalThb={totalThb} onReset={() => {}} />);

describe("SubmitSuccess", () => {
  it("มียอด = แสดงราคา ณ ตอนส่ง + รวม VAT", () => {
    ui(1234);
    expect(screen.getByText("ราคาประมาณ ณ ตอนส่ง 1,234 บาท")).toBeTruthy();
    expect(screen.getByText(/รวม VAT แล้ว/)).toBeTruthy();
  });
  it("ไม่มียอด = ไม่พูดเรื่องราคา", () => {
    ui(null);
    expect(screen.queryByText(/ราคาประมาณ|VAT/)).toBeNull();
  });
});

describe("ส่งสรุปเข้า LINE", () => {
  const item = { kind: "แหวน", metal: "silver", qty: 50, weightG: 3, polish: "เรียบ", plating: null, gemTier: null, gemCount: 0, hasGems: false } as const;
  it("มีชื่อ แบบ และราคา · ไม่มีราคา = ไม่พูดเรื่องราคา", () => {
    const text = lineSummary("สมชาย", [item], 18000);
    for (const part of ["สมชาย", "แหวน", "50 ชิ้น", "3 กรัม", "18,000 บาท"]) expect(text).toContain(part);
    expect(lineSummary("สมชาย", [item], null)).not.toMatch(/บาท|VAT/);
  });
  it("ลิงก์เปิดแชท OA ร้านพร้อมข้อความ · มีรูป = แสดงให้คัดลอก", () => {
    render(<SubmitSuccess name="ก" items={[item]} photoUrls={["blob:x"]} photosMissing={0} totalThb={null} onReset={() => {}} />);
    expect(screen.getByRole("link", { name: "ส่งสรุปเข้า LINE ร้าน" }).getAttribute("href")).toContain("https://line.me/R/oaMessage/%403jjewelry/?");
    expect(screen.getByAltText("รูปแนบ 1")).toBeTruthy();
  });
});
