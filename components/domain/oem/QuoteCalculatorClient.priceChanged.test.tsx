// @vitest-environment jsdom
// 0203: ออกใบส่งยอดที่จอแสดง · ราคาเปลี่ยน = คำนวณใหม่ ให้คนดูแล้วกดเอง (ไม่ออกใบซ้ำอัตโนมัติ)
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const calcPrices = vi.fn();
const saveQuote = vi.fn();
const push = vi.fn();
vi.mock("@/lib/actions/oem", () => ({ calcPrices: (...a: unknown[]) => calcPrices(...a), saveQuote: (...a: unknown[]) => saveQuote(...a) }));
vi.mock("@/lib/actions/catalog-sku", () => ({ createCatalogSku: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

import { ToastProvider } from "@/components/ui/Toast";
import { OEM_ITEM_KIND_OPTIONS, OEM_POLISH_TIER_OPTIONS } from "@/lib/oem/display";
import type { OemSettingData } from "@/lib/oem/types";
import { QuoteCalculatorClient } from "./QuoteCalculatorClient";

const answer = (quoteTotal: number) => ({
  ok: true,
  data: [
    {
      ok: true,
      data: {
        isComplete: true,
        missing: [],
        warnings: [],
        breakdown: {
          nre: { price: 0, cost: 0, lines: [] },
          metal: { perPiece: 0, lines: [] },
          batch: { lines: [] },
          labor: { steps: [], lines: [] },
          costPiece: 10,
          quoteTotal,
          piecesSubtotal: quoteTotal,
          pricePerPiece: 20,
          qRun: 0,
        },
        floors: { margin: { value: 0.3, state: "ok" }, jobValue: { pass: true }, qty: { pass: true }, metalWeight: { applies: false } },
      },
    },
  ],
});
const issue = () => screen.getByRole("button", { name: "ออกใบเสนอราคา" }) as HTMLButtonElement;

async function renderFilled() {
  render(
    <ToastProvider>
      <QuoteCalculatorClient setting={{ marginTargetPct: 0.3, barMarginPct: 0.2, marginHardFloorPct: 0, marginFloorPct: 0 } as OemSettingData} />
    </ToastProvider>
  );
  fireEvent.change(screen.getByLabelText("ประเภทชิ้นงาน"), { target: { value: OEM_ITEM_KIND_OPTIONS[0] } });
  fireEvent.change(screen.getByLabelText("ระดับความยากขัด"), { target: { value: OEM_POLISH_TIER_OPTIONS[0] } });
  fireEvent.change(screen.getByLabelText("น้ำหนัก/ชิ้น (กรัม)"), { target: { value: "3.5" } });
  fireEvent.change(screen.getByLabelText("จำนวน (ชิ้น)"), { target: { value: "50" } });
  await waitFor(() => expect(issue().disabled).toBe(false), { timeout: 3000 });
}

describe("OEM calculator — price changed at issue time", () => {
  it("sends the shown total, recalculates on priceChanged, and needs a second click", async () => {
    calcPrices.mockResolvedValueOnce(answer(10000)).mockResolvedValue(answer(10500));
    saveQuote
      .mockResolvedValueOnce({ ok: false, error: "ราคาเปลี่ยน", priceChanged: true })
      .mockResolvedValue({ ok: true, data: { quoteId: "q1" } });
    await renderFilled();

    fireEvent.click(issue());
    await waitFor(() => expect(calcPrices).toHaveBeenCalledTimes(2), { timeout: 3000 });
    expect(saveQuote.mock.calls[0][0]).toMatchObject({ status: "quoted", expectedTotal: 10000 });
    expect(screen.getAllByText(/เดิมแสดง/).length).toBeGreaterThan(0);
    await waitFor(() => expect(issue().disabled).toBe(false), { timeout: 3000 });
    expect(saveQuote).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();

    fireEvent.click(issue());
    await waitFor(() => expect(push).toHaveBeenCalledWith("/oem/quotes/q1"), { timeout: 3000 });
    expect(saveQuote.mock.calls[1][0]).toMatchObject({ expectedTotal: 10500 });
  });

  it("recalculates after any issue failure, so a gate caused by a new price is visible", async () => {
    calcPrices.mockResolvedValue(answer(10000));
    saveQuote.mockResolvedValue({ ok: false, error: "ต้องใส่เหตุผลอนุมัติ" });
    await renderFilled();
    fireEvent.click(issue());
    await waitFor(() => expect(calcPrices).toHaveBeenCalledTimes(2), { timeout: 3000 });
    expect(screen.queryByText(/เดิมแสดง/)).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });
});
