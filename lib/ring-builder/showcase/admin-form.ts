// lib/ring-builder/showcase/admin-form.ts — ตรรกะฟอร์มหลังบ้าน "หน้าแบบของ 3J" (D2 P3) · pure · ทดสอบ unit ได้
// 🔴 UI เป็นแค่ pre-check — ด่านจริงอยู่ DB (rb_showcase_save) · ห้ามคิดราคาใหม่/ส่วนต่าง/% ที่นี่ (oem-quote-invariants ข้อ 2)
//    needsBigChangeConfirm เทียบ > 2 เท่า / < ครึ่ง เพื่อ UX เท่านั้น (ตรงกับ SQL: เท่ากับ 2 เท่า/ครึ่งพอดี = ไม่ต้องยืนยัน)
import { RING_BUILDER_SIZES } from "../config";
import { cpLength } from "../util";
import { SHOWCASE_LEAD_RANGE, SHOWCASE_PRICE_RANGE } from "./catalog";
import type { ShowcaseAdminDesign, ShowcaseSaveItem } from "./admin-types";

export const NAME_LIMIT = 40;
export const SHORT_NAME_LIMIT = 20;
export const SORT_STEP = 10;

/** ค่าในฟอร์ม — ช่องข้อความเก็บเป็นสตริงตามที่พิมพ์ */
export interface DraftRow {
  key: string;
  known: boolean;
  name: string;
  shortName: string;
  price: string;
  sizeMin: number;
  sizeMax: number;
  lead: string;
  enabled: boolean;
  isDefault: boolean;
  sort: number;
}

export function toDraft(d: ShowcaseAdminDesign): DraftRow {
  return {
    key: d.key, known: d.known, name: d.name, shortName: d.shortName, price: String(d.priceThb), sizeMin: d.sizeMin, sizeMax: d.sizeMax,
    lead: String(d.leadDays), enabled: d.isEnabled, isDefault: d.isDefault, sort: d.sort,
  };
}

export function sortedRows<T extends { sort: number; key: string }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => a.sort - b.sort || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

// ---------------------------------------------------------------------------
// ตัวเลขจากช่องข้อความ — ไม่ใช้ type=number · ไม่แปลงเงียบ
// ---------------------------------------------------------------------------
export type IntParse = { ok: true; value: number } | { ok: false; kind: "empty" | "symbol" | "range" };

/** รับเฉพาะ ASCII digits หรือรูป 1,090 (จุลภาคคั่นหลักพันถูกต้อง) · ไม่ trim (ช่องว่างท้าย = symbol) · เลขศูนย์นำหน้า = symbol */
export function parseIntText(s: string, min: number, max: number): IntParse {
  if (!/[0-9]/.test(s)) return { ok: false, kind: "empty" };
  const plain = /^(0|[1-9][0-9]{0,8})$/.test(s);
  const grouped = /^[1-9][0-9]{0,2}(,[0-9]{3})+$/.test(s);
  if (!plain && !grouped) return { ok: false, kind: "symbol" };
  const n = Number.parseInt(s.replace(/,/g, ""), 10);
  if (!Number.isSafeInteger(n) || n < min || n > max) return { ok: false, kind: "range" };
  return { ok: true, value: n };
}

export const FIELD_MSG = {
  priceEmpty: "ใส่ราคาเป็นตัวเลขจำนวนเต็ม เช่น 950",
  priceRange: `ราคาต้องอยู่ระหว่าง ฿${SHOWCASE_PRICE_RANGE.min} ถึง ฿${SHOWCASE_PRICE_RANGE.max.toLocaleString("en-US")}`,
  priceSymbol: "ใส่เฉพาะตัวเลข ไม่ใส่จุดทศนิยม หรือตัวอักษร",
  sizeOrder: "ไซซ์สูงสุดต้องไม่ต่ำกว่าไซซ์ต่ำสุด",
  sizeRange: `ไซซ์ต้องอยู่ระหว่าง ${RING_BUILDER_SIZES.min}–${RING_BUILDER_SIZES.max}`,
  lead: `ระยะทำต้องเป็นจำนวนวัน ${SHOWCASE_LEAD_RANGE.min}–${SHOWCASE_LEAD_RANGE.max}`,
  name: `ใส่ชื่อ 1–${NAME_LIMIT} ตัวอักษร`,
  shortName: `ชื่อสั้น 1–${SHORT_NAME_LIMIT} ตัวอักษร`,
  hidden: "ชื่อมีอักขระซ่อน — ลบแล้วพิมพ์ใหม่ (ไม่วางจากที่อื่น)",
} as const;

// control (Cc) · format/ล่องหน (Cf) · U+2028/2029 · U+2800 · tag chars — ตรงกับเจตนา rb_text_ok (DB เป็นด่านจริง)
const HIDDEN_RE = /[\p{Cc}\p{Cf}\u2028\u2029\u2800\u3164\uFFA0]/u;

function textError(raw: string, max: number, emptyMsg: string): string | null {
  const t = raw.trim();
  if (HIDDEN_RE.test(t)) return FIELD_MSG.hidden;
  const n = cpLength(t);
  return n < 1 || n > max ? emptyMsg : null;
}

export interface RowErrors {
  name?: string;
  shortName?: string;
  price?: string;
  sizeMin?: string;
  sizeMax?: string;
  lead?: string;
}

export function validateRow(r: DraftRow): RowErrors {
  const e: RowErrors = {};
  const n = textError(r.name, NAME_LIMIT, FIELD_MSG.name);
  if (n) e.name = n;
  const s = textError(r.shortName, SHORT_NAME_LIMIT, FIELD_MSG.shortName);
  if (s) e.shortName = s;
  const p = parseIntText(r.price, SHOWCASE_PRICE_RANGE.min, SHOWCASE_PRICE_RANGE.max);
  if (!p.ok) e.price = p.kind === "range" ? FIELD_MSG.priceRange : p.kind === "symbol" ? FIELD_MSG.priceSymbol : FIELD_MSG.priceEmpty;
  const inRange = (v: number) => Number.isInteger(v) && v >= RING_BUILDER_SIZES.min && v <= RING_BUILDER_SIZES.max;
  if (!inRange(r.sizeMin)) e.sizeMin = FIELD_MSG.sizeRange;
  if (!inRange(r.sizeMax)) e.sizeMax = FIELD_MSG.sizeRange;
  else if (inRange(r.sizeMin) && r.sizeMin > r.sizeMax) e.sizeMax = FIELD_MSG.sizeOrder;
  const l = parseIntText(r.lead, SHOWCASE_LEAD_RANGE.min, SHOWCASE_LEAD_RANGE.max);
  if (!l.ok) e.lead = FIELD_MSG.lead;
  return e;
}

export const hasRowErrors = (e: RowErrors): boolean => Object.keys(e).length > 0;

export type SetIssue = "none_enabled" | "default_invalid" | "default_disabled";
export const SET_ISSUE_MSG: Record<SetIssue, string> = {
  none_enabled: "ต้องเปิดอย่างน้อย 1 แบบ",
  default_invalid: "ต้องมีแบบเริ่มต้น 1 แบบ",
  default_disabled: "แบบเริ่มต้นต้องเปิดอยู่ — เลือกแบบเริ่มต้นใหม่",
};

export function validateSet(rows: readonly DraftRow[]): SetIssue[] {
  const out: SetIssue[] = [];
  if (!rows.some((r) => r.enabled)) out.push("none_enabled");
  const defaults = rows.filter((r) => r.isDefault);
  if (defaults.length !== 1) out.push("default_invalid");
  else if (!defaults[0].enabled) out.push("default_disabled");
  return out;
}

/** แถวที่ "ตรวจแล้วผ่าน" → รายการส่ง DB · ไม่ผ่าน = null */
export function toSaveItem(r: DraftRow): ShowcaseSaveItem | null {
  if (hasRowErrors(validateRow(r))) return null;
  const p = parseIntText(r.price, SHOWCASE_PRICE_RANGE.min, SHOWCASE_PRICE_RANGE.max);
  const l = parseIntText(r.lead, SHOWCASE_LEAD_RANGE.min, SHOWCASE_LEAD_RANGE.max);
  if (!p.ok || !l.ok) return null;
  return {
    key: r.key, name: r.name.trim(), short_name: r.shortName.trim(), price_thb: p.value, size_min: r.sizeMin, size_max: r.sizeMax,
    lead_days: l.value, is_enabled: r.enabled, is_default: r.isDefault, sort: r.sort,
  };
}

// ---------------------------------------------------------------------------
// diff (เทียบ draft กับค่าฐานที่โหลด)
// ---------------------------------------------------------------------------
export type DiffField = "name" | "shortName" | "price" | "size" | "lead" | "enabled" | "isDefault" | "sort";

function priceValue(s: string): number | null {
  const p = parseIntText(s, 0, 100_000_000);
  return p.ok ? p.value : null;
}

/** ฟิลด์ที่ต่างจากฐาน (ช่องข้อความเทียบหลัง trim · ราคา/lead เทียบเชิงตัวเลขถ้าอ่านได้ ไม่งั้นเทียบข้อความ) */
export function diffRow(base: DraftRow, d: DraftRow): DiffField[] {
  const out: DiffField[] = [];
  if (base.name.trim() !== d.name.trim()) out.push("name");
  if (base.shortName.trim() !== d.shortName.trim()) out.push("shortName");
  const bp = priceValue(base.price), dp = priceValue(d.price);
  if (bp === null || dp === null ? base.price !== d.price : bp !== dp) out.push("price");
  if (base.sizeMin !== d.sizeMin || base.sizeMax !== d.sizeMax) out.push("size");
  const bl = priceValue(base.lead), dl = priceValue(d.lead);
  if (bl === null || dl === null ? base.lead !== d.lead : bl !== dl) out.push("lead");
  if (base.enabled !== d.enabled) out.push("enabled");
  if (base.isDefault !== d.isDefault) out.push("isDefault");
  if (base.sort !== d.sort) out.push("sort");
  return out;
}

export function diffSet(base: readonly DraftRow[], draft: readonly DraftRow[]): Map<string, DiffField[]> {
  const m = new Map<string, DiffField[]>();
  for (const d of draft) {
    const b = base.find((x) => x.key === d.key);
    const f = b ? diffRow(b, d) : [];
    if (f.length) m.set(d.key, f);
  }
  return m;
}

/** ราคาเปลี่ยนแรง (ใหม่ > 2 เท่า หรือ < ครึ่งของฐาน) — pre-check ให้ตรงกับ SQL เท่านั้น · ด่านจริง DB */
export function bigPriceChanges(base: readonly DraftRow[], draft: readonly DraftRow[]): { key: string; from: number; to: number }[] {
  const out: { key: string; from: number; to: number }[] = [];
  for (const d of draft) {
    const b = base.find((x) => x.key === d.key);
    if (!b) continue;
    const from = priceValue(b.price), to = priceValue(d.price);
    if (from === null || to === null || from === to) continue;
    if (to > 2 * from || to * 2 < from) out.push({ key: d.key, from, to });
  }
  return out;
}
export const needsBigChangeConfirm = (base: readonly DraftRow[], draft: readonly DraftRow[]): boolean => bigPriceChanges(base, draft).length > 0;

// ---------------------------------------------------------------------------
// ลำดับ ▲▼ — สลับ sort กับแถวข้างเคียง (เปลี่ยน 2 แถว) · sort เท่ากัน = renumber 10,20,…
// ---------------------------------------------------------------------------
export function swapSort(rows: readonly DraftRow[], key: string, dir: "up" | "down"): DraftRow[] {
  const ordered = sortedRows(rows);
  const i = ordered.findIndex((r) => r.key === key);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ordered.length) return [...rows];
  const a = ordered[i], b = ordered[j];
  if (a.sort === b.sort) {
    const swapped = [...ordered];
    swapped[i] = b;
    swapped[j] = a;
    return swapped.map((r, idx) => ({ ...r, sort: (idx + 1) * SORT_STEP }));
  }
  return rows.map((r) => (r.key === a.key ? { ...r, sort: b.sort } : r.key === b.key ? { ...r, sort: a.sort } : r));
}

// ---------------------------------------------------------------------------
// stale_version — โหลดค่าล่าสุดแล้วคงที่ผู้ใช้แก้ไว้ (รายฟิลด์)
// ---------------------------------------------------------------------------
export interface MergeConflict {
  key: string;
  field: DiffField;
  mine: DraftRow;
  theirs: DraftRow;
}

type Cell = Exclude<DiffField, "size">;
const CELL_KEYS: Record<Cell, keyof DraftRow> = { name: "name", shortName: "shortName", price: "price", lead: "lead", enabled: "enabled", isDefault: "isDefault", sort: "sort" };

/**
 * oldBase = ค่าฐานที่ผู้ใช้เริ่มแก้ · mine = ที่พิมพ์ · latest = ล่าสุดจาก DB
 * ฟิลด์ที่ผู้ใช้แก้ (mine ≠ oldBase): ใช้ของผู้ใช้ · ถ้าคนอื่นแก้ฟิลด์เดียวกันเป็นค่าอื่น (ชน) = ใช้ค่าของเขา + บันทึกเป็น conflict (ให้ผู้ใช้เลือก "ใช้ค่าของฉัน")
 * แบบเริ่มต้นจัดการเป็นชุด: ให้มีเพียง 1 แบบเสมอ (ไม่ผสมรายแถวจนได้ 0 หรือ 2 แบบ)
 */
export function mergeAfterStale(oldBase: readonly DraftRow[], mine: readonly DraftRow[], latest: readonly DraftRow[]): { rows: DraftRow[]; conflicts: MergeConflict[] } {
  const conflicts: MergeConflict[] = [];
  const rows = latest.map((l) => {
    const b = oldBase.find((x) => x.key === l.key);
    const m = mine.find((x) => x.key === l.key);
    if (!b || !m) return { ...l };
    const out: DraftRow = { ...l };
    const o = out as unknown as Record<string, unknown>;
    for (const f of Object.keys(CELL_KEYS) as Cell[]) {
      if (f === "isDefault") continue;
      const k = CELL_KEYS[f];
      const mineChanged = diffRow(b, { ...b, [k]: m[k] } as DraftRow).includes(f);
      if (!mineChanged) continue;
      const theirsChanged = diffRow(b, { ...b, [k]: l[k] } as DraftRow).includes(f);
      const same = diffRow({ ...l }, { ...l, [k]: m[k] } as DraftRow).length === 0;
      o[k] = m[k];
      if (theirsChanged && !same) {
        o[k] = l[k];
        conflicts.push({ key: l.key, field: f, mine: m, theirs: l });
      }
    }
    if (m.sizeMin !== b.sizeMin || m.sizeMax !== b.sizeMax) {
      const theirsSize = l.sizeMin !== b.sizeMin || l.sizeMax !== b.sizeMax;
      const same = l.sizeMin === m.sizeMin && l.sizeMax === m.sizeMax;
      if (theirsSize && !same) conflicts.push({ key: l.key, field: "size", mine: m, theirs: l });
      else {
        out.sizeMin = m.sizeMin;
        out.sizeMax = m.sizeMax;
      }
    }
    return out;
  });
  const baseDefault = oldBase.find((r) => r.isDefault)?.key;
  const mineDefault = mine.find((r) => r.isDefault)?.key;
  const latestDefault = latest.find((r) => r.isDefault)?.key;
  let chosen = latestDefault;
  if (mineDefault !== baseDefault && mineDefault !== undefined) {
    chosen = mineDefault;
    if (latestDefault !== baseDefault && latestDefault !== mineDefault) {
      chosen = latestDefault;
      const l = latest.find((r) => r.key === mineDefault);
      const m = mine.find((r) => r.key === mineDefault);
      if (l && m) conflicts.push({ key: mineDefault, field: "isDefault", mine: m, theirs: l });
    }
  }
  return { rows: rows.map((r) => ({ ...r, isDefault: r.key === chosen })), conflicts };
}
