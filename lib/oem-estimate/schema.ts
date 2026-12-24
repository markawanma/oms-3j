// lib/oem-estimate/schema.ts — กฎ input ของหน้า public "ประเมินราคางานสั่งผลิต" (pure · ใช้ได้ทั้ง client/server)
// strict: key เกิน = ปฏิเสธทั้งคำขอ (กัน marginPct/asOfDate/override หลุดเข้าทาง) · DB (0204) ตรวจซ้ำชุดเดียวกัน แก้ที่หนึ่งต้องแก้อีกที่
import { OEM_INVISIBLE_RE } from "@/lib/text/invisible";

export const KINDS = ["แหวน", "สร้อยคอ", "สร้อยข้อมือ", "กำไล", "จี้", "ต่างหู", "อื่นๆ"] as const;
export const METALS = ["silver", "brass"] as const;
export const POLISHES = ["เรียบ", "ปานกลาง", "ละเอียด"] as const;
export const PLATINGS = ["ทอง", "โรเดียม", "พิงค์โกลด์"] as const;

export const MAX_ITEMS = 5;
export const MAX_PHOTOS = 3;
/** ด้านยาวของรูปแนบ: ฟอร์มย่อเหลือเท่านี้ · server รับเกินได้เท่า JOB_PHOTO_DIM_SLACK_PX (ปัดเศษของ encoder) */
export const PHOTO_MAX_PX = 1600;
export const PRICE_MAX_BODY_BYTES = 8 * 1024;
export const SUBMIT_MAX_BODY_BYTES = 4 * 1024 * 1024;
export const NAME_MAX = 80;
export const DETAIL_MAX = 500;
/** ต่างหู: qty = จำนวนคู่ · weightG = ต่อข้าง · การแปลงเป็นชิ้นอยู่ที่ analytics.oem_web_calc_input (0204) จุดเดียว */
export const EARRING_MAX_PAIRS = 5000;

export interface EstimateItem {
  kind: (typeof KINDS)[number];
  metal: (typeof METALS)[number];
  qty: number;
  /** null = ลูกค้าไม่ทราบน้ำหนัก (ไม่มีราคา · ส่งคำขอได้) */
  weightG: number | null;
  polish: (typeof POLISHES)[number];
  plating: (typeof PLATINGS)[number] | null;
  /** หน้า public บอกได้แค่ "มีพลอยฝัง" — ขนาด/จำนวนเม็ดพนักงานกรอกตอนออกใบ · ราคาเว็บไม่รวมพลอย */
  gemTier: null;
  gemCount: 0;
  hasGems: boolean;
}

export interface Contact {
  name: string;
  phone: string | null;
  lineId: string | null;
  email: string | null;
  detail: string | null;
}

export interface PriceResponse {
  items: { estimateThb: number | null }[];
  totalThb: number | null;
}
export interface SubmitResponse {
  ok: true;
  totalThb: number | null;
  photosSaved: number;
}
export type FailureReason =
  | "forbidden" | "too_large" | "timeout" | "bad_body" | "invalid" | "invalid_photo" | "photo_too_large" | "rate_limited" | "server";
export interface Failure {
  ok: false;
  reason: FailureReason;
}

const ITEM_KEYS = new Set(["kind", "metal", "qty", "weightG", "polish", "plating", "gemTier", "gemCount", "hasGems"]);
const PAYLOAD_KEYS = new Set(["name", "phone", "lineId", "email", "detail", "items"]);
export const PHONE_RE = /^\+?[0-9][0-9 -]{7,18}$/;
export const LINE_RE = /^[A-Za-z0-9._@-]{2,50}$/;
export const EMAIL_RE = /^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$/;
export const CONTROL_RE = /[\u0000-\u001F\u007F-\u009F]/;
// detail ขึ้นบรรทัดใหม่/tab ได้
export const DETAIL_CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/;
const LONE_SURROGATE_RE = /\p{Cs}/u;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function oneOf<T extends string>(list: readonly T[], v: unknown): v is T {
  return typeof v === "string" && (list as readonly string[]).includes(v);
}
function inRange(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
}

function parseItem(raw: unknown): EstimateItem | null {
  if (!isPlainObject(raw) || Object.keys(raw).some((k) => !ITEM_KEYS.has(k))) return null;
  const { kind, metal, qty, weightG, polish, gemCount, hasGems } = raw;
  const plating = raw.plating ?? null;
  if (!oneOf(KINDS, kind) || !oneOf(METALS, metal) || !oneOf(POLISHES, polish)) return null;
  if (plating !== null && !oneOf(PLATINGS, plating)) return null;
  if (!inRange(qty, 1, kind === "ต่างหู" ? EARRING_MAX_PAIRS : 10000) || !Number.isInteger(qty)) return null;
  // ทศนิยม <= 2: เทียบกลับหลังปัด (x*100 เป็นจำนวนเต็มใช้ไม่ได้ — 1.15*100 = 114.999…)
  if (weightG !== null && (!inRange(weightG, 0.1, 500) || Math.round(weightG * 100) / 100 !== weightG)) return null;
  if ((raw.gemTier ?? null) !== null || gemCount !== 0 || typeof hasGems !== "boolean") return null;
  return { kind, metal, qty, weightG, polish, plating, gemTier: null, gemCount, hasGems };
}

export function parseItems(raw: unknown): EstimateItem[] | null {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_ITEMS) return null;
  const out: EstimateItem[] = [];
  for (const r of raw) {
    const item = parseItem(r);
    if (!item) return null;
    out.push(item);
  }
  return out;
}

export function parsePriceBody(raw: unknown): EstimateItem[] | null {
  if (!isPlainObject(raw) || Object.keys(raw).some((k) => k !== "items")) return null;
  return parseItems(raw.items);
}

/** undefined = ผิด · null = ไม่ได้กรอก */
function optionalText(v: unknown, ok: (s: string) => boolean): string | null | undefined {
  if (v === undefined || v === null) return null;
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  if (!s) return null;
  return ok(s) ? s : undefined;
}

export function cleanText(s: string, max: number, control: RegExp): boolean {
  return [...s].length <= max && !control.test(s) && !LONE_SURROGATE_RE.test(s);
}

export function parseSubmitPayload(raw: unknown): { contact: Contact; items: EstimateItem[] } | null {
  if (!isPlainObject(raw) || Object.keys(raw).some((k) => !PAYLOAD_KEYS.has(k))) return null;
  const name = optionalText(raw.name, (s) => cleanText(s, NAME_MAX, CONTROL_RE) && !OEM_INVISIBLE_RE.test(s));
  const phone = optionalText(raw.phone, (s) => PHONE_RE.test(s));
  const lineId = optionalText(raw.lineId, (s) => LINE_RE.test(s));
  const email = optionalText(raw.email, (s) => s.length <= 120 && cleanText(s, 120, CONTROL_RE) && EMAIL_RE.test(s));
  const detail = optionalText(raw.detail, (s) => cleanText(s, DETAIL_MAX, DETAIL_CONTROL_RE));
  if (!name || phone === undefined || lineId === undefined || email === undefined || detail === undefined) return null;
  if (!phone && !lineId) return null;
  const items = parseItems(raw.items);
  return items ? { contact: { name, phone, lineId, email, detail }, items } : null;
}

export function parseClientKey(v: unknown): string | null {
  return typeof v === "string" && UUID_RE.test(v) ? v.toLowerCase() : null;
}
