// lib/ring-builder/showcase/catalog.ts — catalog ค่าขายของหน้า /ring-builder (D2 P2) · pure · ไม่มี server-only (client import type + helper ได้)
// ทางข้อมูล: DB (rb_showcase_public) → catalog-server.ts → mapShowcaseCatalog (ที่นี่) → props → RingShowcaseClient → ทุกจุดที่แสดงชื่อ/ราคา/ไซซ์/lead
// 🔴 ราคาแหล่งเดียว (oem-quote-invariants ข้อ 2): ทุกที่ (หัวหน้า · การ์ด · สรุป · aria · LINE · รูปที่บันทึก) อ่านราคาผ่าน catalogPriceThb() จาก catalog ตัวเดียวที่ server ส่งมา
//    client ไม่คำนวณ/ไม่รับราคาจาก URL · โหมด safe (DB ช้า/ล่ม) = ไม่มีตัวเลขราคา/จำนวนวันเลย (ไม่ fallback ไปราคาในโค้ด — หลังเจ้าของแก้ราคา ค่าในโค้ดคือราคาผิด)
// 🔴 mapper fail closed ทีละแถว: key นอก whitelist โค้ด · ชนิด/ช่วงผิด · key ซ้ำ = ทิ้งแถว · เหลือ 0 แบบ = ถือว่าล้ม (null → ผู้เรียกตกโหมด safe) · ประกอบทีละ field ไม่ spread (กัน field ใหม่หลุดฟรี)
import { RING_BUILDER_SIZES } from "../config";
import { cpLength, isInt, isObj } from "../util";
import {
  SAFE_DEFAULT_ID,
  SAFE_DESIGN_DEFAULTS,
  SAFE_DESIGN_ORDER,
  findShowcaseSpec,
  getShowcaseSpec,
  isShowcaseDesignId,
  type ShowcaseDesign,
  type ShowcaseDesignId,
} from "./designs";

/** ช่วงที่ DB บังคับ (CHECK ของ 0197) — mapper ตรวจซ้ำที่ปลายทาง (ไม่เชื่อ payload) */
export const SHOWCASE_PRICE_RANGE = { min: 100, max: 100000 } as const;
export const SHOWCASE_LEAD_RANGE = { min: 1, max: 120 } as const;

/** แบบหนึ่งแบบใน catalog — เฉพาะแบบที่เปิดและมีราคา (live) หรือทุกแบบของโค้ด (safe · ไม่มีราคา/lead) */
export interface CatalogDesign {
  readonly id: ShowcaseDesignId;
  readonly name: string;
  readonly shortName: string;
  readonly sizeMin: number;
  readonly sizeMax: number;
  /** null เฉพาะโหมด safe */
  readonly priceThb: number | null;
  /** null เฉพาะโหมด safe */
  readonly leadDays: number | null;
}

/** ข้อมูลล้วน serialize ได้ (ส่งผ่าน RSC props ไป client) — ไม่มี function/Date */
export interface ShowcaseCatalog {
  readonly mode: "live" | "safe";
  /** เวลาที่ DB ตอบ (live) · null = safe */
  readonly asOf: string | null;
  /** แบบเริ่มต้น — อยู่ใน designs เสมอ */
  readonly defaultId: ShowcaseDesignId;
  /** ตามลำดับที่แสดง */
  readonly designs: readonly CatalogDesign[];
}

const text = (v: unknown, max: number): v is string => typeof v === "string" && v.trim().length > 0 && cpLength(v) <= max && !/[\u0000-\u001f\u007f]/.test(v);

function mapRow(r: unknown): CatalogDesign | null {
  if (!isObj(r) || !isShowcaseDesignId(r.key)) return null;
  if (!text(r.name, 40) || !text(r.short_name, 20)) return null;
  if (!isInt(r.price_thb, SHOWCASE_PRICE_RANGE.min, SHOWCASE_PRICE_RANGE.max)) return null;
  if (!isInt(r.size_min, RING_BUILDER_SIZES.min, RING_BUILDER_SIZES.max) || !isInt(r.size_max, RING_BUILDER_SIZES.min, RING_BUILDER_SIZES.max) || r.size_min > r.size_max) return null;
  if (!isInt(r.lead_days, SHOWCASE_LEAD_RANGE.min, SHOWCASE_LEAD_RANGE.max)) return null;
  return { id: r.key, name: r.name, shortName: r.short_name, sizeMin: r.size_min, sizeMax: r.size_max, priceThb: r.price_thb, leadDays: r.lead_days };
}

/**
 * ผล rb_showcase_public → catalog (live) · โครงบนสุดผิด / ไม่มีแบบที่ผ่านด่านเลย = null (ผู้เรียก throw → ไม่ cache โหมด safe)
 * ลำดับตาม DB (sort, design_key) · default_key ที่ไม่อยู่ในรายการที่เหลือ = แบบแรก
 */
export function mapShowcaseCatalog(raw: unknown): ShowcaseCatalog | null {
  if (!isObj(raw) || !Array.isArray(raw.designs) || typeof raw.as_of !== "string" || raw.as_of.length > 40) return null;
  const designs: CatalogDesign[] = [];
  for (const row of raw.designs) {
    const m = mapRow(row);
    if (m && !designs.some((d) => d.id === m.id)) designs.push(m);
  }
  if (designs.length === 0) return null;
  const defaultId = typeof raw.default_key === "string" && designs.some((d) => d.id === raw.default_key) ? (raw.default_key as ShowcaseDesignId) : designs[0].id;
  return { mode: "live", asOf: raw.as_of, defaultId, designs };
}

/** โหมดปลอดภัย: ทุกแบบของโค้ด · ชื่อ/ไซซ์/ลำดับ/แบบเริ่มต้นเดิม · ไม่มีราคา/lead (design §4.3) */
export function safeCatalog(): ShowcaseCatalog {
  return {
    mode: "safe",
    asOf: null,
    defaultId: SAFE_DEFAULT_ID,
    designs: SAFE_DESIGN_ORDER.map((id) => {
      const d = SAFE_DESIGN_DEFAULTS[id];
      return { id, name: d.name, shortName: d.shortName, sizeMin: d.sizeMin, sizeMax: d.sizeMax, priceThb: null, leadDays: null };
    }),
  };
}

function sizeList(min: number, max: number): number[] {
  const out: number[] = [];
  for (let s = min; s <= max; s++) out.push(s);
  return out;
}

function resolve(c: CatalogDesign): ShowcaseDesign {
  return { ...getShowcaseSpec(c.id), name: c.name, shortName: c.shortName, sizes: sizeList(c.sizeMin, c.sizeMax) };
}

/** แบบที่ประกอบแล้วจาก id — id ไม่อยู่ใน catalog (ปิด/นอก whitelist) = undefined (ไม่ throw · ไม่ fallback) */
export function findCatalogDesign(catalog: ShowcaseCatalog, id: unknown): ShowcaseDesign | undefined {
  if (!isShowcaseDesignId(id) || findShowcaseSpec(id) === undefined) return undefined;
  const c = catalog.designs.find((d) => d.id === id);
  return c ? resolve(c) : undefined;
}

/** แบบจาก id ที่ผ่านด่านแล้ว (อยู่ใน catalog) — ไม่อยู่ = throw */
export function getCatalogDesign(catalog: ShowcaseCatalog, id: ShowcaseDesignId): ShowcaseDesign {
  const d = findCatalogDesign(catalog, id);
  if (!d) throw new Error(`catalog: ไม่มีแบบ "${String(id)}" ใน catalog`);
  return d;
}

/** ทุกแบบตามลำดับที่แสดง */
export function catalogDesigns(catalog: ShowcaseCatalog): ShowcaseDesign[] {
  return catalog.designs.map(resolve);
}

/** id อยู่ใน catalog (เปิดอยู่) ไหม */
export function isCatalogDesignId(catalog: ShowcaseCatalog, id: unknown): id is ShowcaseDesignId {
  return isShowcaseDesignId(id) && catalog.designs.some((d) => d.id === id);
}

/** 🔴 ทางเดียวที่ราคาออกจาก catalog — safe หรือ id ไม่อยู่ = null (ห้ามเดา) */
export function catalogPriceThb(catalog: ShowcaseCatalog, id: unknown): number | null {
  if (catalog.mode !== "live") return null;
  const c = catalog.designs.find((d) => d.id === id);
  return c && c.priceThb !== null ? c.priceThb : null;
}

/** จำนวนวันพรีออเดอร์ของแบบ — safe หรือ id ไม่อยู่ = null */
export function catalogLeadDays(catalog: ShowcaseCatalog, id: unknown): number | null {
  if (catalog.mode !== "live") return null;
  const c = catalog.designs.find((d) => d.id === id);
  return c && c.leadDays !== null ? c.leadDays : null;
}

export function catalogSizeRange(catalog: ShowcaseCatalog, id: ShowcaseDesignId): { min: number; max: number } {
  const c = catalog.designs.find((d) => d.id === id);
  if (!c) throw new Error(`catalog: ไม่มีแบบ "${String(id)}" ใน catalog`);
  return { min: c.sizeMin, max: c.sizeMax };
}

/** "790 บาท" — ทุกที่ที่แสดงราคาต้องผ่านฟังก์ชันนี้ (ห้ามพิมพ์ตัวเลขราคาในคอมโพเนนต์) · โหมด safe / id ไม่อยู่ใน catalog = null (ผู้เรียกต้อง branch ไม่ใช่เดาราคา) */
export function formatPriceThb(catalog: ShowcaseCatalog, id: unknown): string | null {
  const price = catalogPriceThb(catalog, id);
  return price === null ? null : `${price.toLocaleString("en-US")} บาท`;
}

/** "พรีออเดอร์ ทำภายใน 21 วัน" — ต่อแบบ (lead ตั้งแยกได้) · safe / id ไม่อยู่ = null */
export function leadTimeLabel(catalog: ShowcaseCatalog, id: unknown): string | null {
  const days = catalogLeadDays(catalog, id);
  return days === null ? null : `พรีออเดอร์ ทำภายใน ${days} วัน`;
}
