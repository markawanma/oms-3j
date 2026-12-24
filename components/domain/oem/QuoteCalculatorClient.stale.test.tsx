// @vitest-environment jsdom
// คำตอบของคำขอเก่าที่กลับมาช้าต้องไม่ทับผลของค่าที่กรอกล่าสุด
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

afterEach(cleanup);

const calcPrices = vi.fn();
vi.mock("@/lib/actions/oem", () => ({ calcPrices: (...a: unknown[]) => calcPrices(...a), saveQuote: vi.fn() }));
vi.mock("@/lib/actions/catalog-sku", () => ({ createCatalogSku: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import { ToastProvider } from "@/components/ui/Toast";
import { OEM_ITEM_KIND_OPTIONS, OEM_POLISH_TIER_OPTIONS } from "@/lib/oem/display";
import type { OemSettingData } from "@/lib/oem/types";
import { QuoteCalculatorClient } from "./QuoteCalculatorClient";

const answer = (error: string) => ({ ok: true, data: [{ ok: false, error }] });
const qty = () => screen.getByLabelText("จำนวน (ชิ้น)");

describe("OEM calculator — out-of-order responses", () => {
  it("ignores the older response when it resolves after the newer one", async () => {
    let resolveOld!: (v: unknown) => void;
    calcPrices.mockReturnValueOnce(new Promise((r) => (resolveOld = r))).mockResolvedValue(answer("ผลใหม่"));
    render(
      <ToastProvider>
        <QuoteCalculatorClient setting={{ marginTargetPct: 0.3, barMarginPct: 0.2 } as OemSettingData} />
      </ToastProvider>
    );
    fireEvent.change(screen.getByLabelText("ประเภทชิ้นงาน"), { target: { value: OEM_ITEM_KIND_OPTIONS[0] } });
    fireEvent.change(screen.getByLabelText("ระดับความยากขัด"), { target: { value: OEM_POLISH_TIER_OPTIONS[0] } });
    fireEvent.change(screen.getByLabelText("น้ำหนัก/ชิ้น (กรัม)"), { target: { value: "3.5" } });
    fireEvent.change(qty(), { target: { value: "50" } });
    await waitFor(() => expect(calcPrices).toHaveBeenCalledTimes(1), { timeout: 3000 });

    fireEvent.change(qty(), { target: { value: "60" } });
    await waitFor(() => expect(screen.getAllByText("ผลใหม่").length).toBeGreaterThan(0), { timeout: 3000 });

    await act(async () => resolveOld(answer("ผลเก่า")));
    expect(screen.queryByText("ผลเก่า")).toBeNull();
  });
});
