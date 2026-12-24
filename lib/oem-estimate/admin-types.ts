// lib/oem-estimate/admin-types.ts — ชนิดข้อมูลหลังบ้านของคำขอจากหน้าเว็บ (pure · แยกจากไฟล์ "use server")
// มี PII ของลูกค้า: ใช้เฉพาะหน้าใต้ app/(dashboard)/** ห้าม import เข้า app/(quiz)/**
import type { OemPriceCalcInput } from "@/lib/oem/types";
import type { EstimateItem } from "./schema";

export const OEM_REQUEST_STATUSES = ["new", "closed", "spam"] as const;
export type OemRequestStatus = (typeof OEM_REQUEST_STATUSES)[number];
export const OEM_REQUEST_STATUS_TH: Record<OemRequestStatus, string> = { new: "ใหม่", closed: "ปิดแล้ว", spam: "สแปม" };

export type OemRequestEmailStatus = "pending" | "sent" | "skipped" | "failed";
export const OEM_REQUEST_EMAIL_TH: Record<OemRequestEmailStatus, string> = {
  pending: "แจ้งเตือน LINE: รอส่ง",
  sent: "แจ้งเตือน LINE: ส่งแล้ว",
  skipped: "แจ้งเตือน LINE: ไม่ได้ตั้งค่า",
  failed: "แจ้งเตือน LINE: ส่งไม่สำเร็จ",
};

export const OEM_REQUEST_LIST_LIMIT = 100;

/** แบบที่ลูกค้ากรอก + ราคาที่ลูกค้าเห็นตอนส่ง (null = ไม่ได้แสดงราคา)
 * estimateThb = ยอดทั้งแบบ · unitPriceThb = ยอดนั้น / จำนวนชิ้น (ต่างหู: ต่อข้าง) คิดที่ DB (0204) */
export type OemRequestItem = EstimateItem & { estimateThb: number | null; unitPriceThb: number | null };

export const requestItemHasGems = (item: OemRequestItem): boolean => item.hasGems === true;

export interface OemRequestSummary {
  id: string;
  createdAt: string;
  name: string;
  phone: string | null;
  lineId: string | null;
  status: OemRequestStatus;
  emailStatus: OemRequestEmailStatus;
  shownTotal: number | null;
  quoteId: string | null;
  /** ถูกจองไว้ลบแล้วแต่ยังลบไม่จบ — ผูกใบไม่ได้ กดลบอีกครั้ง */
  deleting: boolean;
  itemCount: number;
  hasGems: boolean;
}

export interface OemRequestDetail extends OemRequestSummary {
  email: string | null;
  detail: string | null;
  items: OemRequestItem[];
  /** รหัสภายในต่อแบบ: ทำไมไม่มีราคา (เช่น "1:no_weight") หรือคำเตือนของแบบที่แสดงราคาแล้วแต่ค่าจริงต่ำกว่าเกณฑ์ (below_floor_exact / job_value_exact) */
  priceNote: string | null;
  /** signed URL อายุสั้น · null = สร้างลิงก์ของรูปนั้นไม่สำเร็จ */
  photoUrls: (string | null)[];
}

export const OEM_REQUEST_DELETING_TH = "กำลังลบ กดลบอีกครั้ง";
export const OEM_WEB_MARGIN_NOTE_TH = "margin ของรายการที่เติมราคาเว็บยังไม่หักต้นทุนค่าแบบ";

const PRICE_NOTE_TH: Record<string, string> = {
  no_weight: "ลูกค้าไม่ทราบน้ำหนัก จึงไม่แสดงราคา",
  disabled: "สวิตช์แสดงราคาปิดอยู่",
  metal_not_priced: "โลหะนี้ไม่แสดงราคาหน้าเว็บ",
  no_tiers: "ยังไม่ได้ตั้งขั้นค่ากำเหน็จ",
  below_tier: "จำนวนต่ำกว่าขั้นแรก",
  below_min_weight: "น้ำหนักต่ำกว่า 0.5 กรัม",
  stale_price: "ราคาเงินเก่าเกินกำหนด",
  incomplete: "เรตต้นทุนยังไม่ครบ",
  plating_delta: "ส่วนเพิ่มค่าชุบคำนวณผิดปกติ",
  no_total: "คำนวณยอดไม่ได้",
  below_floor: "ต่ำกว่า margin ขั้นต่ำ จึงไม่แสดงราคา",
  floor_job_value: "ต่ำกว่ามูลค่างานขั้นต่ำ จึงไม่แสดงราคา",
  floor_metal_weight: "น้ำหนักโลหะรวมต่ำกว่าขั้นต่ำ",
  below_floor_exact: "แสดงราคาแล้ว แต่สเปกจริงต่ำกว่า margin ขั้นต่ำ ตรวจก่อนยืนยันราคา",
  job_value_exact: "แสดงราคาแล้ว แต่สเปกจริงต่ำกว่ามูลค่างานขั้นต่ำ ตรวจก่อนยืนยันราคา",
};

/** price_note ("1:no_weight,2:error:22023") → ข้อความไทยรายแบบ · รหัสที่ไม่รู้จักยังบอกว่าต้องตรวจเอง */
export function priceNoteLines(note: string | null): string[] {
  if (!note) return [];
  return note.split(",").map((part) => {
    const at = part.indexOf(":");
    const code = part.slice(at + 1);
    const text = PRICE_NOTE_TH[code] ?? (code.startsWith("error:") ? "ระบบคิดราคาขัดข้อง" : "ต้องตรวจราคาเอง");
    return `แบบที่ ${part.slice(0, at)}: ${text}`;
  });
}

export const OEM_WEB_TIERS_MAX = 5;

/** ค่ากำเหน็จต่อกรัม (เงิน 925) ตามจำนวนชิ้นต่อแบบ — ค่าจริงอยู่ใน DB เท่านั้น ห้ามใส่ใน repo */
export interface OemWebTier {
  minQty: number;
  makingThbPerGram: number;
}

export interface OemWebSetting {
  tiers: OemWebTier[];
  webPriceEnabled: boolean;
}

export interface OemRequestPrefill {
  request: OemRequestDetail;
  /** ผลของ analytics.oem_web_calc_input ต่อแบบ (ต่างหูแปลงคู่→ชิ้นที่ DB แล้ว) */
  inputs: OemPriceCalcInput[];
}
