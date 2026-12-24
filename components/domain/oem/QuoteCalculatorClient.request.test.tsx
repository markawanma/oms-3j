// @vitest-environment jsdom
// เปิดจากคำขอหน้าเว็บ: เติมฟอร์ม + ผูกใบ · ไม่มี request = เหมือนเดิม
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const calcPrices = vi.fn();
const saveQuote = vi.fn();
vi.mock("@/lib/actions/oem", () => ({ calcPrices: (...a: unknown[]) => calcPrices(...a), saveQuote: (...a: unknown[]) => saveQuote(...a) }));
vi.mock("@/lib/actions/catalog-sku", () => ({ createCatalogSku: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

import { ToastProvider } from "@/components/ui/Toast";
import { buildJobInput } from "@/lib/oem/quoteForm";
import { WEB_PRICE_REASON, jobFormFromRequest } from "@/lib/oem/requestPrefill";
import type { OemRequestItem } from "@/lib/oem-estimate/admin-types";
import type { OemPriceCalcInput, OemSettingData } from "@/lib/oem/types";
import { QuoteCalculatorClient, type QuoteRequestPrefill } from "./QuoteCalculatorClient";

const setting = { marginTargetPct: 0.3, barMarginPct: 0.2 } as OemSettingData;
const item: OemRequestItem = { kind: "แหวน", metal: "silver", qty: 3, weightG: 2, polish: "เรียบ", plating: null, gemTier: null, gemCount: 0, hasGems: false, estimateThb: 30, unitPriceThb: 10 };
const input: OemPriceCalcInput = { metal: "silver", itemKind: "แหวน", qty: 3, weightG: 2, polishTier: "เรียบ", platingType: null, gemTier: null, gemCount: 0 };

beforeEach(() => {
  vi.clearAllMocks();
  calcPrices.mockResolvedValue({ ok: true, data: [{ ok: false, error: "x" }] });
  saveQuote.mockResolvedValue({ ok: true, data: { quoteId: "q-1" } });
});
afterEach(cleanup);

describe("jobFormFromRequest", () => {
  it("เติมราคาต่อชิ้นที่ลูกค้าเห็น + เหตุผล", () => {
    const job = jobFormFromRequest(input, item, 30);
    // ราคาเว็บรวมค่าแบบแล้ว = ไม่ใช่แบบใหม่ (ไม่บวก NRE ซ้ำ)
    expect(buildJobInput(job)).toMatchObject({ qty: 3, weightG: 2, unitPriceOverrideThb: 10, priceOverrideReason: WEB_PRICE_REASON, isNewDesign: false });
  });
  it("DB ไม่ได้เก็บราคาต่อชิ้น = ไม่เติม (ไม่หาร estimateThb เอง)", () => {
    const job = jobFormFromRequest(input, { ...item, unitPriceThb: null }, 30);
    expect(job.unitPriceOverrideThb).toBe("");
    expect(job.priceOverrideReason).toBe("");
    expect(job.isNewDesign).toBe(true);
  });
  it("มีพลอย = ไม่เติมราคาทับ และยังคิดราคาไม่ได้จนพนักงานเลือกพลอย", () => {
    const job = jobFormFromRequest(input, { ...item, hasGems: true }, 30);
    expect(job.unitPriceOverrideThb).toBe("");
    expect(job.hasGems).toBe(true);
    expect(job.isNewDesign).toBe(true);
    expect(buildJobInput(job)).toBeNull();
  });
  it("ไม่ทราบน้ำหนัก = ช่องว่าง", () => {
    expect(jobFormFromRequest({ ...input, weightG: undefined }, { ...item, weightG: null, unitPriceThb: null }, 30).weightG).toBe("");
  });
});

const ui = (request?: QuoteRequestPrefill) =>
  render(
    <ToastProvider>
      <QuoteCalculatorClient setting={setting} request={request} />
    </ToastProvider>
  );
const nameBox = () => screen.getByLabelText("ชื่อลูกค้า") as HTMLInputElement;

describe("QuoteCalculatorClient + request", () => {
  it("ไม่มี request = ฟอร์มว่างรายการเดียว ไม่ยิงคำนวณ", async () => {
    ui();
    expect(nameBox().value).toBe("");
    expect((screen.getByLabelText("จำนวน (ชิ้น)") as HTMLInputElement).value).toBe("");
    expect(screen.getByText("รายการงาน (1)")).toBeTruthy();
    expect(calcPrices).not.toHaveBeenCalled();
  });

  it("มี request = เติมลูกค้า/รายการ แล้วผูกใบหลังบันทึกร่าง · ผูกพลาดไม่นับเป็นบันทึกพลาด", async () => {
    const linkQuote = vi.fn().mockResolvedValue({ ok: false });
    ui({ requestId: "r-1", customerName: "คุณเอ", customerContact: "tester", jobs: [jobFormFromRequest(input, item, 30)], linkQuote });
    expect(nameBox().value).toBe("คุณเอ");
    await waitFor(() => expect(calcPrices).toHaveBeenCalled(), { timeout: 3000 });
    expect(calcPrices.mock.calls[0][0][0]).toMatchObject({ qty: 3, unitPriceOverrideThb: 10, marginPct: 0.3 });
    fireEvent.click(screen.getByRole("button", { name: /บันทึกร่าง/ }));
    await waitFor(() => expect(linkQuote).toHaveBeenCalledWith("r-1", "q-1"));
    await screen.findByText(/ผูกกับคำขอจากเว็บไม่สำเร็จ/);
    expect(screen.getByText("บันทึกร่างแล้ว")).toBeTruthy();
  });

  it("บันทึกร่าง → แก้ → บันทึกอีกครั้ง = ใบเดิม (quoteId เดิม) และผูกใบเดิมซ้ำ", async () => {
    const linkQuote = vi.fn().mockResolvedValue({ ok: true });
    ui({ requestId: "r-1", customerName: "คุณเอ", customerContact: "tester", jobs: [jobFormFromRequest(input, item, 30)], linkQuote });
    await waitFor(() => expect(calcPrices).toHaveBeenCalled(), { timeout: 3000 });
    const save = () => screen.getByRole("button", { name: /บันทึกร่าง/ }) as HTMLButtonElement;
    fireEvent.click(save());
    await waitFor(() => expect(linkQuote).toHaveBeenCalledTimes(1));
    fireEvent.change(nameBox(), { target: { value: "คุณบี" } });
    await waitFor(() => expect(save().disabled).toBe(false));
    fireEvent.click(save());
    await waitFor(() => expect(linkQuote).toHaveBeenCalledTimes(2));
    expect(saveQuote.mock.calls[1][0]).toMatchObject({ quoteId: "q-1" });
    expect(linkQuote.mock.calls).toEqual([["r-1", "q-1"], ["r-1", "q-1"]]);
  });
});
