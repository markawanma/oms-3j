// lib/oem-estimate/admin-types.ts — ชนิดข้อมูลหลังบ้านของคำขอจากหน้าเว็บ (pure · แยกจากไฟล์ "use server")
// มี PII ของลูกค้า: ใช้เฉพาะหน้าใต้ app/(dashboard)/** ห้าม import เข้า app/(quiz)/**
import type { OemPriceCalcInput } from "@/lib/oem/types";
import type { EstimateItem } from "./schema";

export const OEM_REQUEST_STATUSES = ["new", "closed", "spam"] as const;
export type OemRequestStatus = (typeof OEM_REQUEST_STATUSES)[number];
export const OEM_REQUEST_STATUS_TH: Record<OemRequestStatus, string> = { new: "ใหม่", closed: "ปิดแล้ว", spam: "สแปม" };

export type OemRequestEmailStatus = "pending" | "sent" | "skipped" | "failed";
export const OEM_REQUEST_EMAIL_TH: Record<OemRequestEmailStatus, string> = {
  pending: "อีเมลแจ้งร้าน: รอส่ง",
  sent: "อีเมลแจ้งร้าน: ส่งแล้ว",
  skipped: "อีเมลแจ้งร้าน: ไม่ได้ตั้งค่า",
  failed: "อีเมลแจ้งร้าน: ส่งไม่สำเร็จ",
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
