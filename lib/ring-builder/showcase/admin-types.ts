// lib/ring-builder/showcase/admin-types.ts — รูปร่างข้อมูลหลังบ้าน "หน้าแบบของ 3J" (D2 P3) · pure · client ใช้ได้
// ที่มา: rb_showcase_admin / rb_showcase_save (0197) → mapShowcaseAdmin (admin-map.ts) ประกอบทีละ field (ไม่ spread)

export interface ShowcasePriceHistoryRow {
  readonly priceThb: number;
  readonly effectiveFrom: string;
}

/** แบบหนึ่งแบบตามที่บันทึกใน DB · known=false = key ที่โค้ดไม่รู้จัก (แสดงเทา · ห้ามเปิด · ส่งค่าเดิมกลับ) */
export interface ShowcaseAdminDesign {
  readonly key: string;
  readonly known: boolean;
  readonly name: string;
  readonly shortName: string;
  readonly priceThb: number;
  readonly priceSince: string | null;
  readonly sizeMin: number;
  readonly sizeMax: number;
  readonly leadDays: number;
  readonly isEnabled: boolean;
  readonly isDefault: boolean;
  readonly sort: number;
  readonly priceHistory: readonly ShowcasePriceHistoryRow[];
}

export interface ShowcaseAuditEntry {
  readonly id: number;
  /** "seed" | "save" */
  readonly action: string;
  /** ป้ายผู้บันทึก (ประกอบที่ server: "ระบบ…" / อีเมล / รหัสย่อ) — ไม่ส่ง uuid ดิบไป client */
  readonly actorLabel: string;
  readonly createdAt: string;
  readonly before: Record<string, Record<string, unknown>> | null;
  readonly after: Record<string, Record<string, unknown>> | null;
}

export interface ShowcaseAdminPayload {
  readonly configVersion: number;
  readonly asOf: string;
  /** เรียงตาม sort แล้ว key */
  readonly designs: readonly ShowcaseAdminDesign[];
  readonly audit: readonly ShowcaseAuditEntry[];
}

/** รายการที่ส่งเข้า rb_showcase_save (10 ฟิลด์ครบเป๊ะ) */
export interface ShowcaseSaveItem {
  key: string;
  name: string;
  short_name: string;
  price_thb: number;
  size_min: number;
  size_max: number;
  lead_days: number;
  is_enabled: boolean;
  is_default: boolean;
  sort: number;
}

export interface ShowcaseSaveInput {
  expectedVersion: number;
  confirmBigChange: boolean;
  items: ShowcaseSaveItem[];
}

export interface ShowcaseSaveResult {
  payload: ShowcaseAdminPayload;
  changed: boolean;
  /** false = DB บันทึกแล้วแต่ revalidate ล้ม → หน้าลูกค้าอาจใช้เวลาถึง 1 นาที */
  revalidated: boolean;
}
