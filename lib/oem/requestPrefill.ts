// lib/oem/requestPrefill.ts — คำขอจากหน้าเว็บ → ฟอร์มคิดราคา (pure · ไม่คิดเงิน ไม่แปลงหน่วย: input มาจาก analytics.oem_web_calc_input แล้ว)
import type { OemPriceCalcInput } from "./types";
import { OEM_DEFAULT_PURITY, createJobForm, type JobForm } from "./quoteForm";
import { requestItemHasGems, type OemRequestItem } from "@/lib/oem-estimate/admin-types";

export const WEB_PRICE_REASON = "ราคาจากหน้าเว็บ";

/** ราคาต่อชิ้นที่ลูกค้าเห็น ใช้พิมพ์ทับได้เมื่อ DB เก็บไว้ และแบบนั้นไม่มีพลอย
 * (ราคาเว็บไม่รวมพลอย/ค่าฝัง — ทับราคาแบบมีพลอย = ให้พลอยฟรี) · ห้ามหาร estimateThb เอง */
export function webUnitPrice(item: OemRequestItem): number | null {
  const v = item.unitPriceThb;
  return !requestItemHasGems(item) && typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;
}

export function jobFormFromRequest(input: OemPriceCalcInput, item: OemRequestItem, defaultMarginPct: number): JobForm {
  const metal = input.metal;
  const unitPrice = webUnitPrice(item);
  return {
    ...createJobForm(defaultMarginPct),
    metal,
    purity: OEM_DEFAULT_PURITY[metal],
    itemKind: input.itemKind ?? "",
    weightG: input.weightG == null ? "" : String(input.weightG),
    qty: String(input.qty),
    polishTier: input.polishTier ?? "",
    // ลูกค้าบอกแค่ "มีพลอยฝัง" — พนักงานต้องเลือกขนาด/จำนวนเองก่อนจึงคิดราคาได้
    hasGems: requestItemHasGems(item),
    gemTier: input.gemTier ?? "",
    gemCount: input.gemTier ? String(input.gemCount) : "",
    hasPlating: !!input.platingType,
    platingType: input.platingType ?? "",
    unitPriceOverrideThb: unitPrice === null ? "" : String(unitPrice),
    priceOverrideReason: unitPrice === null ? "" : WEB_PRICE_REASON,
    // ราคาเว็บรวมค่าแบบแล้ว — ปล่อยเป็น "แบบใหม่" จะบวก NRE ซ้ำ
    isNewDesign: unitPrice === null,
  };
}
