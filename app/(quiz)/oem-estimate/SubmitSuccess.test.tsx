// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SubmitSuccess } from "./_components/SubmitSuccess";

afterEach(cleanup);
const ui = (totalThb: number | null) => render(<SubmitSuccess items={[]} photosMissing={0} totalThb={totalThb} onReset={() => {}} />);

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
