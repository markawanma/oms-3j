// @vitest-environment jsdom
// ระหว่างคิดราคาใหม่ calc บนจอยังเป็นค่าเก่า — ปุ่มออกใบเสนอราคาต้องปิด
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

afterEach(cleanup);

import { createJobForm } from "@/lib/oem/quoteForm";
import type { OemSettingData } from "@/lib/oem/types";
import { QuoteResultPanel } from "./QuoteResultPanel";

// เฉพาะ field ที่แผงอ่านเพื่อตัดสินปุ่ม
const calc = {
  isComplete: true,
  missing: [],
  warnings: [],
  breakdown: { nre: { price: 0, cost: 0 }, costPiece: 10, quoteTotal: 1000, piecesSubtotal: 1000, pricePerPiece: 20 },
  floors: { margin: { value: 0.3, state: "ok" }, jobValue: { pass: true }, qty: { pass: true }, metalWeight: { applies: false } },
} as never;

const panel = (calcLoading: boolean) => (
  <QuoteResultPanel
    items={[{ key: "a", job: { ...createJobForm(30), qty: "50" }, calc, calcLoading, calcError: null }]}
    setting={{ marginHardFloorPct: 0, marginFloorPct: 0 } as OemSettingData}
    allInputsValid
    discountThb="0"
    onDiscountThbChange={vi.fn()}
    discountReason=""
    onDiscountReasonChange={vi.fn()}
    approvalNote=""
    onApprovalNoteChange={vi.fn()}
    barValidUntil=""
    onBarValidUntilChange={vi.fn()}
    onSaveDraft={vi.fn()}
    onIssueQuote={vi.fn()}
    savingDraft={false}
    savingQuote={false}
    saveError={null}
  />
);

const issue = () => screen.getByRole("button", { name: "ออกใบเสนอราคา" }) as HTMLButtonElement;

describe("QuoteResultPanel — issue button while recalculating", () => {
  it("enabled with a settled calc, disabled while a new one is loading", () => {
    const view = render(panel(false));
    expect(issue().disabled).toBe(false);
    view.rerender(panel(true));
    expect(issue().disabled).toBe(true);
  });
});
