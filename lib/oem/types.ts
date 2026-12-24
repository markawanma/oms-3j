// lib/oem/types.ts — types shared by the OEM pricing-floor write layer
// (lib/actions/oem.ts) and its client UI. Kept OUT of the "use server" file
// (which may only export async functions), same split as lib/catalog/types.ts.
//
// Column/shape mirrors, 1:1, of:
//   supabase/migrations/0061_oem_cost_rate.sql  (oem_rate_def, oem_cost_rate,
//     oem_setting, oem_metal_price, v_oem_rate_status, v_oem_readiness)
//   supabase/migrations/0062_oem_quote_calc.sql (oem_price_calc's jsonb
//     return, oem_quote, v_oem_quote)
//
// IMPORTANT: there is no pricing formula anywhere in this file or in
// lib/actions/oem.ts. The only implementation of §2.2's 6-line formula is
// analytics.oem_price_calc (0062) — everything here is shape only.

export type OemMetal = "silver" | "gold" | "brass" | "silver999" | "product";

/** The 3 metals oem_metal_price (per-gram spot pricing) applies to —
 * silver999 (เงินแท่ง) is explicitly EXCLUDED: bar prices come from
 * analytics.silver_price_daily (a fixed sell price per size, not a per-gram
 * rate an admin enters), so OemMetalPriceMap below must not gain a 4th key
 * just because OemMetal did. See docs/3j-jewelry/analytics/design-oem-bar-quote.md D1. */
export type OemProductionMetal = Exclude<OemMetal, "silver999" | "product">;

/** เงินแท่ง 99.99% ขนาดที่ขายจริง — 0.5/1/3/5/10 บาท ใช้คอลัมน์
 * bar_0_5_baht…bar_10_baht ของ silver_price_daily; 1_kg ใช้ kilo_sell_vat
 * (ทั้งใบ VAT-inclusive ตามมติ) ไม่ใช่ kilo_sell — ห้าม "ปรับปรุง" ไปใช้ตัวนั้น. */
export type OemBarSize = "0_5_baht" | "1_baht" | "3_baht" | "5_baht" | "10_baht" | "1_kg";

export const OEM_BAR_SIZE_LABEL_TH: Record<OemBarSize, string> = {
  "0_5_baht": "0.5 บาท",
  "1_baht": "1 บาท",
  "3_baht": "3 บาท",
  "5_baht": "5 บาท",
  "10_baht": "10 บาท",
  "1_kg": "1 กิโลกรัม",
};

export type OemInputUnit =
  | "pieces_per_day"
  | "pieces_per_hour"
  | "minutes_per_piece"
  | "thb_per_day"
  | "thb_per_batch"
  | "thb_per_piece"
  | "thb_per_unit"
  | "pieces_per_batch"
  | "uses_per_mold"
  | "pct"
  | "count"
  | "hours_per_day"
  | "seeds_per_hour"
  | "thb_per_gram";

export type OemScopeKind = "none" | "material" | "tier" | "dept" | "plating" | "item_kind";
export type OemCostBucket = "nre" | "batch" | "piece" | "seed" | "rate" | "policy";
export type OemPriority = "P0" | "P1" | "P2";
export type OemAppliesWhen = "always" | "if_plating" | "if_setting" | "if_new_design" | "if_gold";

// ============================================================================
// Rate status / readiness (v_oem_rate_status, v_oem_readiness)
// ============================================================================

/** One (rate_key, scope) row — a rate_def item crossed with every scope value
 * it's expected to have (oem_rate_scope_option), LEFT JOINed against the
 * shop's latest answer. is_missing=true means the intake form still needs
 * this cell filled in. */
export interface OemRateStatusRow {
  rateKey: string;
  scope: string;
  groupCode: string;
  seq: number;
  labelTh: string;
  questionTh: string;
  inputUnit: OemInputUnit;
  scopeKind: OemScopeKind;
  costBucket: OemCostBucket | null;
  priority: OemPriority;
  appliesWhen: OemAppliesWhen;
  dependsOn: string[] | null;
  value: number | null;
  effectiveFrom: string | null;
  note: string | null;
  isMissing: boolean;
}

/** v_oem_readiness — the single number the intake checklist page leads with:
 * can this shop price ANY OEM job yet (baseline P0/applies_when=always
 * items only — job-specific P0s like plating are checked per-quote by
 * getMissingRates instead). */
export interface OemReadiness {
  p0Total: number;
  p0Filled: number;
  p0Missing: number;
  canQuote: boolean;
}

export interface UpsertOemRateInput {
  rateKey: string;
  value: number;
  /** '-' (or omitted) for scope_kind='none' rates; a real scope value
   * (e.g. 'silver', 'ขัด', 'แหวน') otherwise — see oem_rate_scope_option. */
  scope?: string | null;
  effectiveFrom?: string | null;
  note?: string | null;
}

export interface DeleteOemRateInput {
  rateKey: string;
  scope: string;
  effectiveFrom: string;
}

// ============================================================================
// Shop settings (oem_setting)
// ============================================================================

export interface OemSettingData {
  /** all *_pct fields are fractions 0..1 (e.g. 0.30 = 30%). */
  marginTargetPct: number;
  marginDiscountCapPct: number;
  marginFloorPct: number;
  marginHardFloorPct: number;
  nreMaxSharePct: number;
  minJobValueThb: number;
  quoteValidDaysSilver: number;
  quoteValidDaysGold: number;
  quoteValidDaysBrass: number;
  /** 0078: margin แฝงอยู่ในราคาเว็บของเงินแท่งอยู่แล้ว (ไม่กระทบราคาที่ลูกค้าเห็น) —
   * ใช้อนุมานต้นทุนย้อนกลับ (cost = price × (1 − barMarginPct)) เพื่อให้รายการ
   * เงินแท่งไหลเข้าด่านส่วนลด/margin ขั้นต่ำแบบเดียวกับงานผลิต ไม่ใช่ตัวตั้งราคา —
   * ดู D2 ใน design-oem-bar-quote.md. */
  barMarginPct: number;
  formulaVersion: number;
}

export interface UpsertOemSettingInput {
  marginTargetPct?: number | null;
  marginDiscountCapPct?: number | null;
  marginFloorPct?: number | null;
  marginHardFloorPct?: number | null;
  nreMaxSharePct?: number | null;
  minJobValueThb?: number | null;
  quoteValidDaysSilver?: number | null;
  quoteValidDaysGold?: number | null;
  quoteValidDaysBrass?: number | null;
  barMarginPct?: number | null;
  // 0079/0080: seller_* — the shop's own info printed on the quotation
  // header (analytics.oem_setting.seller_*, edited from /oem/rates'
  // "ข้อมูลร้านเรา (หัวกระดาษ)" section). Sent through the SAME
  // oem_setting_upsert RPC call as the margin/floor fields above — see
  // saveOemSetting's comment on why there is only ever one RPC round trip
  // here, never two separate writes.
  //
  // 3-state semantics on every TEXT scalar field below (0080 — fixes a real
  // UAT bug where the owner could never clear an already-filled field):
  //   omit / null -> leave unchanged
  //   ''          -> clear back to null
  //   anything else -> overwrite (server trims)
  // The two ARRAY fields (sellerAddressLines/sellerTerms) work differently —
  // there's no "leave unchanged" for them; the caller always sends the full
  // current list (or `[]` to clear it entirely), same as before 0080.
  // sellerVatRegistered is a checkbox, always a real boolean from the form,
  // never a "leave unchanged" signal — stays plain coalesce semantics.
  sellerLegalName?: string | null;
  sellerBranchLabel?: string | null;
  sellerAddressLines?: string[] | null;
  sellerTaxId?: string | null;
  sellerVatRegistered?: boolean | null;
  sellerPhone?: string | null;
  sellerLine?: string | null;
  sellerEmail?: string | null;
  sellerWebsite?: string | null;
  sellerTerms?: string[] | null;
}

// ============================================================================
// SKU picker (analytics.v_dim_product, read-only) — lets a quote item label
// itself with an existing product for traceability. NEVER returns
// unit_cost/effective_unit_cost/margin_pct — those are retail cost/margin
// figures, unrelated to (and more sensitive than) OEM job pricing, which
// analytics.oem_price_calc computes independently. 0166: listPrice (ราคาขายปลีกสาธารณะ
// ของแคตตาล็อก) อนุญาต — ใช้เป็นราคาตั้งต้นของรายการสินค้า (metal='product') และ pre-check
// "ต่ำกว่าแคตตาล็อกต้องมีเหตุผล" ฝั่งฟอร์มเท่านั้น (ด่านจริงอยู่ที่ DB). As of
// 2026-08, silver_weight_g is null on all 301 SKUs and silver_purity is a
// flat 0.925 across the board, so this deliberately does NOT try to prefill
// weight/purity from a selected SKU — see QuoteJobItemCard's picker copy,
// which says so out loud rather than let the user assume it did.
// ============================================================================

export interface OemProductOption {
  productId: string;
  sku: string;
  name: string;
  category: string | null;
  /** 0166: ราคาขายปลีกในแคตตาล็อก (public) — null = SKU ไม่มีราคา / เพิ่งสร้างใหม่. ห้ามเติม unit_cost ตรงนี้ */
  listPrice: number | null;
}

// ============================================================================
// Metal price (oem_metal_price)
// ============================================================================

// S2/H2: `source`/`asOfDate` were both dropped from this input — see
// saveMetalPrice()'s comment in lib/actions/oem.ts for why (surface
// reduction for `source`, a genuinely unguarded write path for `asOfDate`).
export interface SaveMetalPriceInput {
  metal: OemMetal;
  priceThbPerGram: number;
}

/** Latest known price per metal (analytics.oem_metal_price, one row per
 * metal — the shop's current answer, not history). null = never set.
 * OemProductionMetal (not OemMetal) — silver999 is never a key here. */
export type OemMetalPriceMap = Record<
  OemProductionMetal,
  {
    /** บาท/กรัม ของโลหะ 100% (ที่ DB เก็บ — หน่วยเดียวกับสูตร weight × purity × price) */
    priceThbPerGram: number;
    asOfDate: string;
    source: string;
    /** 0186 (R4): ค่าที่ผู้ใช้กรอก (ทอง = ราคาสมาคมขายออกบาทละ · ทองเหลือง = บาท/กก.) + หน่วย — null เมื่อแถวมาจากการกรอกต่อกรัมตรง/แถวเก่าก่อน 0186 (ไม่แปลงย้อนกลับ — ห้ามอนุมานฐานจากตัวเลข) */
    inputValue?: number | null;
    inputUnit?: "assoc965_sell_per_baht" | "thb_per_kg" | null;
  } | null
>;

/** input ของ saveMetalPriceInput (0186) — ทอง/ทองเหลืองเท่านั้น · กรอกด้วยหน่วยหน้างานจริง ให้ DB แปลง (วันที่ = วันนี้ไทยเสมอ ย้อนวันไม่ได้) */
export interface SaveMetalPriceInputInput {
  metal: "gold" | "brass";
  /** ทอง = ราคาสมาคมฯ ทองคำแท่ง 96.5% ฝั่งขายออก บาทละ · ทองเหลือง = บาท/กก. · รับข้อความ (ตัด , ให้) หรือตัวเลข ทศนิยมไม่เกิน 2 ตำแหน่ง */
  inputValue: string | number;
}

/** ผลของ saveMetalPriceInput — ค่าที่ "server เก็บจริง" (หน้าจอต้องโชว์ค่านี้ ไม่ใช่ค่า preview ฝั่ง client) */
export interface SaveMetalPriceInputResult {
  metal: "gold" | "brass";
  asOfDate: string;
  /** บาท/กรัม โลหะ 100% ที่ DB เก็บ (ปัด 4 ตำแหน่งแล้ว) */
  priceThbPerGram: number;
  inputValue: number;
  inputUnit: "assoc965_sell_per_baht" | "thb_per_kg";
}

// ============================================================================
// Price calc (oem_price_calc jsonb contract — mirrors the shape documented in
// 0062's header comment, 1:1). This is a PREVIEW shape only; the formula that
// produces it lives exclusively in analytics.oem_price_calc.
// ============================================================================

export interface OemPriceCalcInput {
  metal: OemMetal;
  /** matches oem_rate_scope_option for flask_capacity_pieces, e.g. 'แหวน'.
   * Required for silver/gold/brass; unused/absent for metal='silver999'
   * (bar mode has no item_kind — see D3 in design-oem-bar-quote.md). */
  itemKind?: string;
  /** 'เรียบ' | 'ปานกลาง' | 'ละเอียด'. Unused for silver999. */
  polishTier?: string;
  /** pieces (production metals) or bars (silver999) — same field, different unit label in the UI. */
  qty: number;
  /** net metal weight per piece, grams. Unused for silver999 — a bar's
   * weight is implied by barSize (not linear across sizes), never entered. */
  weightG?: number;
  /** default true server-side if omitted (assume NRE applies unless told otherwise). Unused for silver999. */
  isNewDesign?: boolean;
  /** required for gold (no safe default across K); silver/brass default. Unused for silver999. */
  purity?: number | null;
  /** 'ทอง' | 'โรเดียม' | 'พิงค์โกลด์'; omit/null = no plating. Unused for silver999. */
  platingType?: string | null;
  /** 'เล็ก' | 'กลาง' | 'ใหญ่'; omit/null = no gems. Unused for silver999. */
  gemTier?: string | null;
  /** gems per piece; default 0. Unused for silver999. */
  gemCount?: number | null;
  /** default current_date — pins metal price + rate lookups (reprint uses the saved quote's value).
   * 0078: for silver999 this is CLIENT-SIDE DISPLAY ONLY (what price the user saw when they
   * built the quote) — the server always looks up TODAY (Asia/Bangkok), never this value,
   * so a client can't pin an old bar price. See D3. */
  asOfDate?: string | null;
  /** margin to CHARGE, fraction [0,1) — 0063: omit to use oem_setting.margin_target_pct.
   * This is the number floors.margin judges (not the blended margin_actual_pct).
   * Not applicable to silver999 — margin there is inferred from oem_setting.bar_margin_pct
   * server-side and never accepted from the client (D2 §3 — accepting it would let a
   * caller fake a margin to dodge the discount/floor gates). */
  marginPct?: number | null;
  /** 0078 (silver999 only): 0.5/1/3/5/10 บาท / 1 กก. — required when metal='silver999'. */
  barSize?: OemBarSize | null;
  /** 0078 (silver999 only): ค่ายิงเลเซอร์รูปภาพ บาท/ชิ้น, optional, >= 0. */
  engraveImageThb?: number | null;
  /** 0078 (silver999 only): ค่ายิงเลเซอร์ตัวอักษร บาท/ชิ้น, optional, >= 0. */
  engraveTextThb?: number | null;
  /** 0163 (silver999 only): ราคาพิเศษต่อแท่ง (บาท, ไม่รวม engrave, VAT-inclusive เหมือนราคาเว็บ) —
   * null/undefined = ใช้ราคาเว็บวันนี้ตามเดิม. ห้ามต่ำกว่าทุน (ตัดสินที่ DB เท่านั้น — client ไม่รู้ทุน). */
  barPriceOverrideThb?: number | null;
  /** 0163 (silver999 only): เหตุผลราคาพิเศษ — บังคับเมื่อมี barPriceOverrideThb, ห้ามส่งเมื่อไม่มีราคา. */
  barPriceOverrideReason?: string | null;
  /** 0166 (product only): ผูกสินค้าจากแคตตาล็อก — มี = โหมด catalog (ชื่อ/ทุนอ่านจาก DB · ห้ามส่ง unitCostThb) ·
   * ไม่มี = โหมดไม่มี SKU (ต้องมี productName + unitCostThb). */
  productId?: string | null;
  /** 0166 (product, ไม่มี productId เท่านั้น): ชื่อรายการ — ผ่านด่านอักขระล่องหน/ยาว ≤200 ที่ DB */
  productName?: string | null;
  /** 0166 (product): ราคาต่อชิ้น (บาท) — ผู้ขายกรอก/ตั้งต้นจาก list price ของแคตตาล็อก แก้ได้อิสระ */
  unitPriceThb?: number | null;
  /** 0166 (product, ไม่มี productId เท่านั้น): ทุนต่อชิ้น (บังคับ) */
  unitCostThb?: number | null;
  /** 0166 (product): เหตุผลราคา — บังคับเมื่อมี productId และราคาต่ำกว่า list price ของแคตตาล็อก (DB ตัดสิน) */
  priceReason?: string | null;
  /** 0169 (silver/gold/brass เท่านั้น): ราคาต่อชิ้นที่ผู้ใช้พิมพ์ทับ (บาท · รวมทุกอย่างที่ระบบแสดงเป็น "ราคา/ชิ้น") — ต้นทุนยังคิดจากสูตรเหมือนเดิม ·
   * ต่ำกว่า margin floor ได้เมื่อใส่เหตุผล · ต่ำกว่าทุนต่อชิ้นห้ามเสมอ (DB ตัดสิน) · null/ไม่ส่ง = ราคาจาก margin % ตามเดิม. */
  unitPriceOverrideThb?: number | null;
  /** 0169: เหตุผลราคาที่พิมพ์ทับ — บังคับเมื่อมี unitPriceOverrideThb (ต้องมีตัวอักษร/ตัวเลขจริง) · ห้ามส่งเมื่อไม่มีราคา. */
  priceOverrideReason?: string | null;
}

export interface OemMissingRateEntry {
  rateKey: string;
  scope: string;
  questionTh: string;
  priority: OemPriority;
}

export interface OemLaborStep {
  key: string;
  minutes: number | null;
  thb: number;
}

export interface OemBatchLine {
  key: "flask" | "plating";
  capacity: number | null;
  count: number | null;
  cost: number | null;
}

/** 0078: breakdown.bar — present (non-null) only when metal='silver999'.
 * The snapshot of what was actually charged for the bar itself, deliberately
 * WITHOUT kilo_buy/buy_per_baht (buy-back price) anywhere — see D3's
 * "ห้ามเด็ดขาด" note. marginPctEmbedded is report-only (never gates anything —
 * see floors.margin.value staying null for bar items). */
export interface OemBarBreakdown {
  size: OemBarSize;
  /** silver_price_daily column this size read from (e.g. 'bar_1_baht', 'kilo_sell_vat') — debug/audit only. */
  priceColumn: string;
  /** the bar's own sell price for this size, EXCLUDING engrave — same number checkable on the shop's own website. */
  barPricePerPiece: number | null;
  engraveImageThb: number | null;
  engraveTextThb: number | null;
  /** oem_setting.bar_margin_pct at calc time — report-only (see D2/D3, never gates a floor). */
  marginPctEmbedded: number | null;
  /** "today" (Asia/Bangkok) the server looked up — null when no row was found for today. */
  asOfDate: string | null;
  /** e.g. "13:02" — which scrape slot (09:00/16:00/23:55) this row came from, when known. */
  sheetTime: string | null;
  capturedAt: string | null;
  source: string | null;
  /** 0163: ราคาเว็บวันนั้น — มีเฉพาะเมื่อมี override (barPricePerPiece ในกรณีนั้นคือราคาที่คิดจริง = ราคาพิเศษ).
   * หน้า admin เท่านั้น — ห้ามส่งเข้า PrintableQuote. */
  webPricePerPiece?: number | null;
  /** 0163: มีเฉพาะเมื่อผู้ขายกรอกราคาพิเศษ. ผู้กรอก/เวลา = oem_quote.updated_by/updated_at. */
  override?: { thb: number; reason: string } | null;
}

/** 0166: breakdown.product — มีเฉพาะ metal='product'. หน้า admin เท่านั้น: มีทุน/เหตุผล/ราคาแคตตาล็อก
 * ⇒ ห้ามส่งเข้า PrintableQuote (ไม่มี field รองรับ — ด่านคือ type boundary ของ lib/oem/printableQuote.ts). */
export interface OemProductBreakdown {
  productId: string | null;
  sku: string | null;
  name: string;
  category: string | null;
  costSource: "catalog" | "manual";
  /** catalog = cost_type ของ SKU ('fixed'|'spot'|'spec') · manual = 'manual' */
  costBasis: string | null;
  catalogListPrice: number | null;
  unitPriceThb: number;
  /** null = เทียบไม่ได้ (ไม่มี list price / รายการไม่มี SKU) */
  belowCatalog: boolean | null;
  priceReason: string | null;
}

/** 0169: breakdown.production_override — มีเฉพาะงานผลิตที่ผู้ใช้พิมพ์ราคาต่อชิ้นทับ. หน้า admin เท่านั้น: มีราคาจากสูตร + เหตุผล
 * ⇒ ห้ามส่งเข้า PrintableQuote (ไม่มี field รองรับ — ด่านคือ type boundary ของ lib/oem/printableQuote.ts). */
export interface OemProductionOverride {
  thb: number;
  reason: string;
  /** ราคาต่อชิ้นที่สูตร (margin %) ให้ — เทียบกับราคาที่พิมพ์ */
  formulaPricePerPiece: number | null;
  /** 0170: margin ที่ใช้คิดค่า NRE (CAD/ปริ้น 3D/ก้อนยาง) ของรายการนี้ = margin ของราคาที่พิมพ์ (0 เมื่อราคา <= ทุน · เพดาน 0.95) ·
   * null = ไม่มี NRE หรือคำนวณไม่ครบ. DB คำนวณ — ฟอร์มแค่แสดง. */
  nreMarginUsed: number | null;
}

export interface OemPriceBreakdown {
  qRun: number;
  rejectPctTotal: number;
  metal: {
    perPiece: number;
    grossLossPct: number | null;
    /** 0066: metal lost as polishing dust — recovery ~0, charged in full
     * (§1.5, โลหะที่หายตอนขัด). Not netted by recovery_rate_pct — see 0066
     * header. null = polish_loss_pct not filled in yet. */
    polishLossPct: number | null;
    /** 0066: what basis effective_loss_pct/metal_loss_multiplier were computed
     * on — currently always 'effective' when present; kept for audit. */
    lossBasis: string | null;
    /** 0066: THIS is the loss rate actually used in the formula (L_eff =
     * grossLossPct * (1 - recovery) + polishLossPct). Was already returned by
     * 0062 but nothing read it — see OemCalcBreakdown for why it must be shown. */
    effectiveLossPct: number | null;
    /** 0066: 1 + effectiveLossPct — the multiplier actually applied to the raw
     * metal value. */
    metalLossMultiplier: number | null;
    priceUsed: number | null;
    priceSource: string | null;
  };
  labor: { perPiece: number; steps: OemLaborStep[] };
  batch: { perPiece: number; lines: OemBatchLine[] };
  nre: { cad: number | null; print3d: number | null; mold: number | null; cost: number; price: number };
  /** 0078: non-null only when metal='silver999'. null for every production item. */
  bar?: OemBarBreakdown | null;
  /** 0166: non-null only when metal='product'. */
  product?: OemProductBreakdown | null;
  /** 0169: non-null only เมื่อผู้ใช้พิมพ์ราคาต่อชิ้นทับ (งานผลิต). */
  productionOverride?: OemProductionOverride | null;
  costPiece: number;
  pricePerPiece: number;
  /** null when is_complete=false — do not trust/display a partial total. */
  quoteTotal: number | null;
  /** BLENDED margin over the whole job (incl. pass-through metal) — reported
   * only, never gated. Null when is_complete=false. For gold this is much
   * lower than marginPctUsed by design (§2.3) — see floors.margin.blended,
   * same number, kept here too since 0062 always returned it at this path. */
  marginActualPct: number | null;
  /** 0063: the margin rate actually applied while pricing (input marginPct,
   * else oem_setting.margin_target_pct). Same value as floors.margin.value. */
  marginPctUsed: number;
}

export type OemMarginState = "ok" | "discount_zone" | "needs_approval_note" | "hard_floor_breach" | null;

export interface OemFloors {
  qty: { pass: boolean | null; moq: number | null; actual: number };
  jobValue: { pass: boolean | null; min: number };
  metalWeight: { pass: boolean | null; applies: boolean };
  /** 0063: `value` (margin CHARGED) is what state/pass is judged on — this is
   * the decision variable. `blended` is the whole-job margin incl. pass-
   * through metal, display-only (gold's blended is ~0.3% by design, not a
   * bug — see 0063 header). `target` is oem_setting.margin_target_pct, for
   * showing "vs. your usual target" context. */
  margin: { state: OemMarginState; value: number | null; blended: number | null; target: number | null };
  /** 0078: present only when metal='silver999' — "is today's bar price on file at
   * all" (server always looks up TODAY, Asia/Bangkok, `=` only, no yesterday
   * fallback). pass=false is what blocks quoted status for a bar item (see the
   * missing[] entry with rate_key='silver_bar_price' for the reason to show). */
  priceFresh?: { pass: boolean; asOfDate: string | null; todayBkk: string };
  /** 0163: มีเฉพาะเมื่อมีราคาพิเศษ. pass=false = ต่ำกว่าทุน (preview ได้ แต่ออกใบไม่ได้ — oem_quote_save ปฏิเสธ)
   * · pass=null = ตัดสินไม่ได้ (ไม่มีราคาเว็บ/ราคารับซื้อคืนวันนี้ — isComplete=false อยู่แล้ว). */
  barPrice?: { applies: boolean; pass: boolean | null };
  /** 0169: มีเฉพาะงานผลิตที่พิมพ์ราคาทับ. pass=false = ราคาที่พิมพ์ต่ำกว่าทุนต่อชิ้น (ออกใบไม่ได้ ไม่มีทางลัด — oem_quote_save ปฏิเสธ) ·
   * pass=null = ตัดสินไม่ได้ (คำนวณไม่ครบ). */
  priceVsCost?: { applies: boolean; pass: boolean | null };
}

export interface OemPriceCalcResult {
  isComplete: boolean;
  missing: OemMissingRateEntry[];
  breakdown: OemPriceBreakdown;
  floors: OemFloors;
  warnings: string[];
  formulaVersion: number;
}

// ============================================================================
// Quotes (oem_quote / v_oem_quote) — v2 (0075): multi-item quotes, discount
// gated on margin_after_discount_pct, renegotiation, B2B billing. input/calc
// on the HEADER are now null for every quote saved through oem_quote_save v2
// (the per-item calc lives on oem_quote_item/v_oem_quote_item instead); they
// stay non-null only on the two rows that predate this migration and were
// backfilled a single item each — see 0075's header comment.
// ============================================================================

export type OemQuoteStatus = "draft" | "quoted" | "won" | "lost" | "expired" | "rejected" | "superseded";

/** One line of p_items for oem_quote_save (0075, 9-arg). `input` is the exact
 * oem_price_calc payload (unchanged, same as pre-v2 SaveQuoteInput.input).
 * product_id/sku_snapshot/product_name_snapshot come from the SKU picker in
 * QuoteJobItemCard (getOemProducts()) — all three are optional; a job with
 * no matching SKU (new design) simply omits them, same as before. */
export interface OemQuoteItemInput {
  input: OemPriceCalcInput;
  productId?: string | null;
  skuSnapshot?: string | null;
  productNameSnapshot?: string | null;
}

export interface SaveQuoteInput {
  items: OemQuoteItemInput[];
  quoteId?: string | null;
  status?: "draft" | "quoted";
  /** required when the calc's margin (any item) OR margin_after_discount_pct
   * is below marginFloorPct — a free-text reason, not a permission check
   * (this app has one write-tier today; see 0062 header comment). */
  approvalNote?: string | null;
  /** 0064: oem_quote_save's p_customer_name/p_customer_contact — added by the
   * frontend phase to close a gap (columns existed, no write path). */
  customerName?: string | null;
  customerContact?: string | null;
  /** 0075: flat THB discount off quote_total, gated against
   * margin_after_discount_pct server-side. Defaults to 0 when omitted. */
  discountThb?: number | null;
  discountReason?: string | null;
  /** 0163: วันยืนราคา (YYYY-MM-DD) — ใช้เมื่อใบมีรายการเงินแท่งราคาพิเศษเท่านั้น
   * (บังคับตอน quoted · ไม่เกินวันนี้+30 · DB ตรวจ). ไม่มีราคาพิเศษ = ห้ามส่ง (DB ปฏิเสธ). */
  barValidUntil?: string | null;
  /** 0203: ยอดสุทธิที่จอแสดงตอนกดออกใบ — บังคับเมื่อ status='quoted' · DB ไม่ออกใบถ้ายอดที่คำนวณใหม่ไม่ตรง */
  expectedTotal?: number | null;
}

export interface SetQuoteStatusInput {
  quoteId: string;
  status: OemQuoteStatus;
  lostReason?: string | null;
  lostTo?: string | null;
}

// ============================================================================
// Deposit (0081: analytics.oem_quote.deposit_mode/deposit_input +
// analytics.oem_quote_set_deposit). Only 'draft'/'quoted' quotes accept a
// write here — the RPC rejects every other status (won/lost/rejected/
// expired/superseded), same reasoning as vat_mode below: those are closed
// documents, no retroactive money edits.
// ============================================================================

export type OemDepositMode = "pct" | "thb";

export interface SetQuoteDepositInput {
  quoteId: string;
  /** null clears the deposit entirely (oem_quote_set_deposit's p_mode=null
   * branch) — input is ignored/must be null in that case. */
  mode: OemDepositMode | null;
  /** 'pct': a FRACTION 0-1 (0.5 = 50%) — the caller (DepositDialog) is
   * responsible for dividing the 0-100 the user typed by 100 before this is
   * built; nothing in this action layer/UI may let a user type 0.5 directly.
   * 'thb': a THB amount, > 0, must not exceed the quote's current
   * grandTotal (also re-checked server-side, the real gate). */
  input: number | null;
}

// ============================================================================
// VAT display mode (0082: analytics.oem_quote.vat_mode/vat_rate +
// analytics.oem_quote_set_vat_mode). grandTotal never changes with this —
// display only. Only 'draft'/'quoted' quotes accept a write; 'breakdown' is
// additionally rejected server-side when the shop hasn't ticked
// sellerVatRegistered yet (see SellerProfile.vatRegistered).
// ============================================================================

export interface SetQuoteVatModeInput {
  quoteId: string;
  mode: "included" | "breakdown";
}

/** oem_quote_renegotiate (0075) — issues a NEW quote row (new quote_no) with
 * a different discount, copying the original's items verbatim (no
 * recompute — the customer was quoted at the rates live on the original
 * date). The old row becomes 'superseded'. Only valid on a 'quoted', not-yet-
 * expired quote. */
export interface RenegotiateQuoteInput {
  quoteId: string;
  newDiscountThb: number;
  reason?: string | null;
}

export interface OemCustomerAddress {
  line1?: string | null;
  line2?: string | null;
  subdistrict?: string | null;
  district?: string | null;
  province?: string | null;
  /** analytics.dim_geo.province_code (e.g. "TH-10") for the province above —
   * added 2026-08 so the province dropdown (getOemProvinces) can round-trip
   * a known province through edit without re-matching by name text. Purely
   * additive/optional: address jsonb has zero shape validation server-side
   * (see parseBillAddress), so old rows saved before this field existed
   * still read back fine with provinceCode undefined. Display always uses
   * `province` (the Thai name), never this code. */
  provinceCode?: string | null;
  postalCode?: string | null;
}

/** oem_quote_set_billing (0075) — upserts the ONE analytics.oem_customer row
 * this quote is billed to. Only valid on a 'quoted' or 'won' quote. Not wired
 * to any UI yet this phase (see QuoteDetailClient) — plumbing for the tax
 * invoice phase. */
/** 0164: แก้ชื่อลูกค้า/ช่องทางติดต่อบนใบ (oem_quote.customer_name/customer_contact) — ทุกสถานะยกเว้น
 * lost/rejected/superseded · ส่งว่าง = ล้างเป็น null (ไม่ใช่คงค่าเดิม) */
export interface SetQuoteCustomerInput {
  quoteId: string;
  customerName?: string | null;
  customerContact?: string | null;
}

export interface SetQuoteBillingInput {
  quoteId: string;
  legalName: string;
  taxId?: string | null;
  phone?: string | null;
  contactChannel?: string | null;
  address?: OemCustomerAddress | null;
  /** 0086: สำนักงานใหญ่/สาขาที่ ... ของผู้ซื้อ — key ใหม่ใน p_customer jsonb
   * เดิม (ไม่ใช่ parameter ใหม่ของ RPC, ดู 0086 หัวไฟล์) OPTIONAL ที่ layer นี้
   * เหมือน taxId แต่ setQuoteBilling (lib/actions/oem.ts) บังคับกรอกเมื่อ taxId
   * มีค่า — ตัวด่านจริงสุดท้ายคือ oem_receipt_issue เอง (ปฏิเสธออกใบถ้าผู้ซื้อมี
   * tax_id แต่ไม่มี branch_label). */
  branchLabel?: string | null;
}

export interface OemQuoteRow {
  id: string;
  quoteNo: string;
  customerName: string | null;
  customerContact: string | null;
  /** null for every v2-saved quote (multi-item) — see per-item calc in
   * OemQuoteItemRow via getQuoteItems/v_oem_quote_item instead. Non-null only
   * on the two pre-0075 rows that were never re-saved. */
  input: OemPriceCalcInput | null;
  calc: OemPriceCalcResult | null;
  costPiece: number | null;
  pricePerPiece: number | null;
  nreCost: number | null;
  nrePrice: number | null;
  piecesSubtotal: number | null;
  quoteTotal: number | null;
  /** blended margin over the whole job (display-only, see OemPriceBreakdown). */
  marginActualPct: number | null;
  /** 0063: margin rate actually charged — the MIN across items for a v2 quote
   * (what the single-item hard-floor gate judged). */
  marginChargedPct: number | null;
  qRun: number | null;
  flaskCount: number | null;
  platingBatchCount: number | null;
  status: OemQuoteStatus;
  approvalNote: string | null;
  approvedBy: string | null;
  quoteValidUntil: string | null;
  lostReason: string | null;
  lostTo: string | null;
  /** UTC current_date comparison — kept for backward compat, but every UI in
   * this app should read isExpiredTh/daysLeftTh instead (0078 D5). */
  isExpired: boolean;
  daysLeft: number | null;
  /** 0078: same computation, compared against Asia/Bangkok "today" instead
   * of UTC current_date — matters for the 00:00–07:00 ICT window every
   * morning, and specifically for metal='silver999' items whose
   * quote_valid_days=0 makes that window the whole difference between
   * "expired" and "not". Prefer these two over isExpired/daysLeft everywhere. */
  isExpiredTh: boolean;
  daysLeftTh: number | null;
  createdAt: string;
  updatedAt: string;
  // ---- 0075 additions ----
  /** Flat THB discount off quoteTotal. */
  discountThb: number;
  discountReason: string | null;
  /** quoteTotal - discountThb — what the customer actually owes. */
  grandTotal: number | null;
  /** Aggregate margin across all items AFTER discountThb, gold pass-through
   * excluded — the number the discount hard-floor gate actually judges (NOT
   * marginActualPct/marginChargedPct). */
  marginAfterDiscountPct: number | null;
  /** Set only when this quote was produced by oem_quote_renegotiate. */
  parentQuoteId: string | null;
  parentQuoteNo: string | null;
  rootQuoteId: string | null;
  customerId: string | null;
  /** 0082: 'included' (default — document writes one line: "ราคารวม VAT
   * แล้ว") or 'breakdown' (document splits into pre-VAT price / VAT / net).
   * grandTotal is identical either way — this only controls how the print
   * page presents it. Write via setQuoteVatMode (draft/quoted only;
   * 'breakdown' additionally requires the shop to have
   * sellerVatRegistered=true). NOTE: this migration NARROWED the DB
   * constraint from 3 values ('add_7'/'included'/'none', 0075, never
   * wired to any arithmetic) down to these 2 — 'add_7'/'none' are no
   * longer legal values anywhere, DB or app. */
  vatMode: "included" | "breakdown";
  /** 0082: snapshot of the VAT rate this quote was priced/issued under
   * (e.g. 0.07 = 7%) — NOT a live constant. Re-derive every "7%" label from
   * this field (fmtPct(vatRate)), never hardcode "7%" in a component: an
   * old quote issued under a different rate must keep printing that rate
   * verbatim, forever, even after the country's VAT rate changes and new
   * quotes start at a new default. */
  vatRate: number;
  /** 0082: grandTotal computed backward through (1 + vatRate), rounded once
   * — see v_oem_quote's header comment for why this must never be
   * recomputed client-side (independent rounding of base and amount can
   * disagree with grandTotal by 1 satang). null only when grandTotal is
   * null (never priced yet). */
  vatBaseThb: number | null;
  /** 0082: grandTotal - vatBaseThb (the REMAINDER, not a second independent
   * round) — vatBaseThb + vatAmountThb === grandTotal exactly, always. Read
   * this directly; do not derive vatAmountThb = round(vatBaseThb * vatRate)
   * yourself, it can be off by 1 satang from grandTotal. */
  vatAmountThb: number | null;
  /** 0081: RAW user input, not a computed amount — 'pct': fraction 0-1
   * (0.5 = 50%). 'thb': a flat THB amount. null = this quote has no deposit
   * configured. Write via setQuoteDeposit (draft/quoted only). */
  depositMode: OemDepositMode | null;
  depositInput: number | null;
  /** 0081: computed server-side from depositMode/depositInput against the
   * CURRENT grandTotal (v_oem_quote) — null when depositMode is null OR
   * grandTotal is null. Never recompute this client-side (see
   * balanceThb's comment — grandTotal can change on renegotiate, and this
   * number must always match what the view says NOW, not what it said when
   * the deposit was set). */
  depositAmountThb: number | null;
  /** 0081: depositMode/depositInput normalized to a fraction 0-1 either way
   * ('pct' passes depositInput through; 'thb' divides by grandTotal) — the
   * number to feed fmtPct() for a "มัดจำ 50%"-style label regardless of
   * which mode the user chose. null under the same conditions as
   * depositAmountThb. */
  depositPctEffective: number | null;
  /** 0081: grandTotal - depositAmountThb. DELIBERATELY not clamped to 0 —
   * can go NEGATIVE if the deposit was set as a flat THB amount and the
   * quote was later renegotiated down below that amount (oem_quote_renegotiate
   * clamps depositInput down to the new grandTotal when it can, but a
   * quote edited via oem_quote_save on a draft is NOT re-clamped — see
   * 0081's column comment). Any UI showing this MUST warn when < 0, never
   * silently floor it at 0. null under the same conditions as
   * depositAmountThb. */
  balanceThb: number | null;
  itemCount: number;
  // ---- 0077 additions (v_oem_quote LEFT JOIN analytics.oem_customer) ----
  // Populated only after setQuoteBilling has been called on this quote at
  // least once (customer_id set). null on every quote that hasn't been
  // billed yet — NOT an error, just "not filled in".
  billLegalName: string | null;
  billTaxId: string | null;
  billPhone: string | null;
  billContactChannel: string | null;
  /** Parsed defensively from oem_customer.address (jsonb, never shape-
   * validated by the RPC that writes it — see lib/oem/display.ts's
   * parseBillAddress). null if never set OR if the stored jsonb doesn't
   * look like an OemCustomerAddress at all. */
  billAddress: OemCustomerAddress | null;
  /** 0086: สาขาผู้ซื้อ (สำนักงานใหญ่/สาขาที่ ...) — บังคับกรอกเมื่อ billTaxId
   * มีค่า (นิติบุคคล) ก่อนออกใบกำกับภาษีเต็มรูปได้ (ดู oem_receipt_issue §0086).
   * NOTE: v_oem_quote (0077) ไม่ได้ expose คอลัมน์นี้ (0086 จงใจไม่แตะ view นั้น
   * — ดู migration header) ฟิลด์นี้จึงถูกเติมเข้ามาทีหลังจาก analytics.oem_customer
   * โดยตรงใน getQuote/getQuotes (attachBillBranchLabels), ไม่ใช่จาก QUOTE_COLUMNS. */
  billBranchLabel: string | null;
  // ---- 0084 additions (v_oem_quote appended past vat_amount_thb — §7 of
  // design-oem-payment-invoice.md) — computed FRESH every read at DEAL level
  // (sum across the whole root_quote_id chain, not just this row's own
  // quote_id — see that view's comment). Never re-derive these client-side. ----
  /** Sum of amount_thb across every 'issued' oem_receipt in this deal. */
  paidThb: number | null;
  /** grandTotal - paidThb. DELIBERATELY not clamped to 0 or floored — can go
   * NEGATIVE after a renegotiate lowers grandTotal below money already
   * collected (0085 opened that path on the owner's explicit instruction —
   * "ต่อได้ แต่ขึ้นคำเตือนตัวใหญ่", not blocked at the DB). Any UI reading this
   * MUST show a prominent warning when < 0 — it means the shop owes the
   * customer a refund. Never silently floor it at 0 (same rule as
   * OemQuoteRow.balanceThb above, now doubly true because this number is
   * backed by REAL money already received, not just a planned deposit). */
  outstandingThb: number | null;
  /** paidThb >= grandTotal. null when grandTotal is null (never priced). */
  isFullyPaid: boolean | null;
  /** Count of 'issued' receipts across the whole deal (chain), not just this row. */
  receiptCount: number | null;
}

/** analytics.oem_quote_item / v_oem_quote_item (0075) — one priced line per
 * quote. `input`/`calc` are the EXACT oem_price_calc payload/result for this
 * line (same contract oem_quote.input/calc used pre-v2), so a saved quote
 * reprints at the rates that were live when quoted. */
export interface OemQuoteItemRow {
  id: string;
  shopId: string;
  quoteId: string;
  quoteNo: string;
  seq: number;
  productId: string | null;
  skuSnapshot: string | null;
  productNameSnapshot: string | null;
  input: OemPriceCalcInput;
  calc: OemPriceCalcResult;
  qty: number;
  costPiece: number | null;
  pricePerPiece: number | null;
  /** qty * pricePerPiece for this line only — excludes NRE (rolls up onto
   * the quote header instead, summed across items). */
  itemTotal: number | null;
  qRun: number | null;
  flaskCount: number | null;
  platingBatchCount: number | null;
  marginChargedPct: number | null;
  createdAt: string;
  updatedAt: string;
}

export const OEM_METAL_LABEL_TH: Record<OemMetal, string> = {
  silver: "เงิน 925",
  gold: "ทอง",
  brass: "ทองเหลือง",
  silver999: "เงินแท่ง 99.99%",
  product: "สินค้า/บริการ",
};

export const OEM_QUOTE_STATUS_LABEL_TH: Record<OemQuoteStatus, string> = {
  draft: "ร่าง",
  quoted: "เสนอราคาแล้ว",
  won: "ปิดงาน",
  lost: "แพ้งาน",
  expired: "หมดอายุ",
  rejected: "ปฏิเสธ",
  superseded: "ถูกแทนที่",
};

/** analytics.dim_geo — global 77-province list (+ 'TH-XX' unknown, excluded
 * here), shared with lib/actions/crm.ts's getCrmEditOptions (same table,
 * same shape). Kept as its own OEM-side action (getOemProvinces) rather than
 * importing crm.ts's CrmProvinceOption so the OEM module's write layer
 * doesn't reach across into an unrelated module for a 2-field type. */
export interface OemProvinceOption {
  code: string;
  nameTh: string;
}

// ============================================================================
// Receipts / tax invoices (0084: analytics.oem_receipt, oem_receipt_issue,
// oem_receipt_void, analytics.v_oem_receipt) — "รับชำระเงิน + ใบเสร็จรับเงิน/
// ใบกำกับภาษี". Unlike oem_quote (a "เอกสารมีชีวิต" that renegotiates in
// place), a receipt is IMMUTABLE once issued: no update RPC exists anywhere,
// only void (issued -> void) + reissue-as-a-brand-new-row. Every money figure
// here (amountThb, vatBaseThb, vatAmountThb, grandTotalSnapshot,
// paidBeforeThb, balanceAfterThb) was computed ONCE server-side at issue time
// and frozen — never recompute any of them client-side, same rule as every
// other OEM money figure in this app (see lib/actions/oem.ts's header).
// ============================================================================

export type OemReceiptKind = "deposit" | "partial" | "final";
export type OemReceiptStatus = "issued" | "void";
export type OemReceiptPaymentMethod = "transfer" | "cash" | "other";

export const OEM_RECEIPT_KIND_LABEL_TH: Record<OemReceiptKind, string> = {
  deposit: "เงินมัดจำ",
  partial: "ชำระบางส่วน",
  final: "ชำระงวดสุดท้าย",
};

export const OEM_RECEIPT_STATUS_LABEL_TH: Record<OemReceiptStatus, string> = {
  issued: "ออกแล้ว",
  void: "ยกเลิกแล้ว",
};

export const OEM_PAYMENT_METHOD_LABEL_TH: Record<OemReceiptPaymentMethod, string> = {
  transfer: "โอนเงิน",
  cash: "เงินสด",
  other: "อื่นๆ",
};

/** analytics.oem_receipt.seller_snapshot (jsonb) — frozen copy of
 * oem_setting.seller_* AT THE MOMENT this receipt was issued. Deliberately
 * NOT the same object as SellerProfile (lib/oem/sellerProfile.ts): that type
 * describes the shop's CURRENT, editable info; this one is what a specific
 * historical document actually printed and must keep printing forever, even
 * after the owner edits their profile tomorrow. */
export interface OemReceiptSellerSnapshot {
  legalName: string | null;
  displayName: string | null;
  branchLabel: string | null;
  addressLines: string[] | null;
  taxId: string | null;
  phone: string | null;
}

/** analytics.oem_receipt / analytics.v_oem_receipt (0084) — one row = one
 * payment received = one tax document. Read-only from the app's perspective
 * past issueReceipt (getReceipts/getReceipt map this shape; there is no
 * "update" input type because no update RPC exists — see file header). */
export interface OemReceiptRow {
  id: string;
  shopId: string;
  quoteId: string;
  receiptNo: string;
  kind: OemReceiptKind;
  status: OemReceiptStatus;
  /** Amount actually received, VAT-inclusive (gross). */
  amountThb: number;
  /** VAT rate snapshot from the quote at issue time (e.g. 0.07) — NOT a live
   * constant. Re-derive every "7%" label from this field, never hardcode. */
  vatRate: number;
  /** round(amountThb / (1 + vatRate), 2). */
  vatBaseThb: number;
  /** amountThb - vatBaseThb — the REMAINDER, not independently rounded.
   * vatBaseThb + vatAmountThb === amountThb exactly, always. */
  vatAmountThb: number;
  /** วันที่รับเงินจริง (tax point) — may differ from issueDate if backdated
   * within the "not in the future" gate. */
  receivedDate: string;
  /** วันที่ออกเอกสาร (เวลาไทย ณ ตอนเรียก oem_receipt_issue). */
  issueDate: string;
  paymentMethod: OemReceiptPaymentMethod | null;
  paymentRef: string | null;
  /** บรรทัดรายการบนเอกสาร — RPC auto-generates a Thai sentence from `kind` +
   * quote_no when not overridden at issue time. */
  description: string;
  sellerSnapshot: OemReceiptSellerSnapshot;
  buyerLegalName: string;
  buyerTaxId: string | null;
  /** Always null today — analytics.oem_customer has no branch-label column
   * yet (see 0084's column comment on oem_receipt.buyer_branch_label). Kept
   * on the shape because the DB column exists and is legally meaningful once
   * a data source is added; nothing in this app writes it yet. */
  buyerBranchLabel: string | null;
  /** Parsed defensively the same way OemQuoteRow.billAddress is — see
   * lib/oem/display.ts's parseBillAddress (buyer_address is unvalidated jsonb). */
  buyerAddress: OemCustomerAddress | null;
  /** Quote number this receipt was issued against — a SNAPSHOT (text, not a
   * live join) taken at issue time. May not match quoteNo below if the deal
   * was renegotiated afterwards (informational only — see the DB column
   * comment: never use this to compute anything, read v_oem_quote for that). */
  quoteNoSnapshot: string;
  /** grand_total of the quote row this receipt was issued against, AT THAT
   * TIME — informational only, goes stale the moment the deal is
   * renegotiated. Never use to compute today's outstanding balance (read
   * OemQuoteRow.outstandingThb for that). */
  grandTotalSnapshot: number;
  /** Sum of every OTHER 'issued' receipt in this deal's chain, as of just
   * before this one was issued (deal-level, not per quote_id — see 0084 §6). */
  paidBeforeThb: number;
  /** grandTotalSnapshot - (paidBeforeThb + amountThb) — the deal's remaining
   * balance immediately after this receipt, AT ISSUE TIME. Also goes stale
   * after a later renegotiate; historical record only. */
  balanceAfterThb: number;
  voidReason: string | null;
  voidedAt: string | null;
  voidedBy: string | null;
  /** Set when this receipt was issued to replace a voided one (chain link —
   * see IssueReceiptInput.reissuedFrom). null on a normal, non-reissue receipt. */
  reissuedFromReceiptId: string | null;
  /** 0180 (I2): ใบแจ้งหนี้ที่ใบเสร็จนี้ชำระ (null = รับเงินแบบไม่อ้างใบ — ใบเสร็จเดิมทุกใบก่อน 0180 เป็น null) · กำหนดตอนออกใบเสร็จเท่านั้น แก้ภายหลังไม่ได้ */
  invoiceId: string | null;
  /** 0180: เลขที่ใบแจ้งหนี้ ณ ตอนออกใบเสร็จ (snapshot — พิมพ์ซ้ำได้เหมือนเดิมแม้ใบแจ้งหนี้ถูกยกเลิกทีหลัง) · null เมื่อ invoiceId เป็น null (DB บังคับเป็นคู่) */
  invoiceNoSnapshot: string | null;
  createdBy: string | null;
  createdAt: string;
  // ---- from v_oem_receipt's join (not stored on oem_receipt itself) ----
  /** quote_no of quoteId's CURRENT row (may differ from quoteNoSnapshot —
   * see that field's comment). */
  quoteNo: string;
  /** Whether the quote row this receipt points at (quoteId, not the deal's
   * current active row) is still active (status <> 'superseded'). Describes
   * ONE row, not the whole deal — see v_oem_receipt's header comment in 0084. */
  isDealActive: boolean;
}

/** analytics.oem_receipt_issue (0084) — the ONLY way a receipt is created.
 * Every amount/date gate (paid-so-far vs. grand_total, received_date not in
 * the future, seller/buyer completeness) is enforced server-side; this input
 * shape is belt-and-braces validated client-side first, same posture as
 * every other write in lib/actions/oem.ts. */
export interface IssueReceiptInput {
  quoteId: string;
  /** Gross amount actually received (VAT-inclusive), > 0, <= 100,000,000
   * (matches the DB's own range check — see 0084's NaN-safety comment). */
  amountThb: number;
  /** ISO date (YYYY-MM-DD), Bangkok calendar date, must not be in the future. */
  receivedDate: string;
  kind: OemReceiptKind;
  paymentMethod?: OemReceiptPaymentMethod | null;
  paymentRef?: string | null;
  /** Overrides the RPC's auto-generated Thai sentence when non-empty. */
  description?: string | null;
  /** Set only when reissuing to replace a voided receipt — must point at a
   * receipt already in 'void' status in this shop, not yet reissued from. */
  reissuedFrom?: string | null;
  /** 0180 (I2): ผูกใบเสร็จนี้กับใบแจ้งหนี้ (uuid ของ analytics.oem_invoice) — ส่งเมื่อรับเงินตามใบแจ้งหนี้เท่านั้น ·
   * 🔴 ยอด (amountThb) ต้องเท่ายอดใบแจ้งหนี้เป๊ะ และ kind ต้องแมป (deposit -> deposit · balance -> final) — ผู้เรียกอ่านยอดจาก
   * OemInvoiceRow.amountThb ห้ามคำนวณเอง · DB ตรวจซ้ำทุกด่าน (ดีลเดียวกัน · issued · ไม่ paid · ไม่ stale · reissue ต้องอ้างใบเดียวกับใบเดิม)
   * ไม่ส่ง/null = รับเงินแบบเดิมทุกประการ (ไม่เปลี่ยนพฤติกรรมของ flow ที่ไม่ใช้ใบแจ้งหนี้) */
  invoiceId?: string | null;
}

/** analytics.oem_receipt_void (0084) — issued -> void, one-way, reason
 * mandatory (DB-enforced). There is no "undo void" — a mistaken void must be
 * followed by a fresh issueReceipt (optionally chained via reissuedFrom). */
export interface VoidReceiptInput {
  receiptId: string;
  reason: string;
}

// ============================================================================
// Invoices / ใบแจ้งหนี้ (0179: analytics.oem_invoice, oem_invoice_issue,
// oem_invoice_void, analytics.v_oem_invoice) — แจ้งยอดมัดจำ (deposit) / ยอดคงเหลือ (balance).
// ไม่ใช่ใบกำกับภาษี. เอกสารตายตัวเหมือนใบเสร็จ: issued -> void ทางเดียว ไม่มี RPC แก้เนื้อหา.
// 🔴 client ไม่เคยส่งยอดเงิน: IssueInvoiceInput ไม่มี field จำนวนเงินโดยตั้งใจ (มีเทสต์ล็อก) —
// DB อ่านยอดจาก v_oem_quote เอง (deposit = deposit_amount_thb · balance = outstanding_thb).
// ทุกตัวเลขเงินใน OemInvoiceRow ถูกคำนวณครั้งเดียวฝั่ง DB ตอนออกใบแล้วแช่แข็ง — ห้ามคำนวณซ้ำฝั่ง client.
// ============================================================================

export type OemInvoiceKind = "deposit" | "balance";
export type OemInvoiceStatus = "issued" | "void";
/** 0179: 'paid' ยังไม่เกิด (ต้องรอ 0180 ผูกใบเสร็จ) — แต่ type รับไว้แล้วเพื่อให้ UI ไม่ต้องแก้ตอน 0180 */
export type OemInvoicePaymentState = "unpaid" | "paid" | "void";
export type OemInvoiceVatDisplay = "none" | "included" | "breakdown";

export const OEM_INVOICE_KIND_LABEL_TH: Record<OemInvoiceKind, string> = {
  deposit: "แจ้งยอดมัดจำ",
  balance: "แจ้งยอดคงเหลือ",
};

export const OEM_INVOICE_STATUS_LABEL_TH: Record<OemInvoiceStatus, string> = {
  issued: "ออกแล้ว",
  void: "ยกเลิกแล้ว",
};

export const OEM_INVOICE_PAYMENT_STATE_LABEL_TH: Record<OemInvoicePaymentState, string> = {
  unpaid: "รอชำระ",
  paid: "ชำระแล้ว",
  void: "ยกเลิกแล้ว",
};

/** ข้อความที่พิมพ์บนใบมัดจำ (มติเจ้าของ 16 ต.ค. 69: มัดจำ = ชำระก่อนเริ่มงาน) */
export const OEM_INVOICE_PAY_BEFORE_WORK_TH = "ชำระก่อนเริ่มงาน";
/** มติเจ้าของ 16 ต.ค. 69 (design §15.1): บรรทัดคงที่บนกระดาษทุกใบ ไม่ขึ้นกับ vat_display */
export const OEM_INVOICE_NOT_TAX_INVOICE_TH = "เอกสารนี้ไม่ใช่ใบกำกับภาษี";

/** หนึ่งบรรทัดของ lines_snapshot — DB ประกอบทีละคีย์ (ไม่มีต้นทุน/margin/calc) · ตัวอ่านฝั่ง TS เลือกเฉพาะ 6 คีย์นี้ซ้ำอีกชั้น */
export interface OemInvoiceLine {
  seq: number;
  name: string;
  sku: string | null;
  qty: number;
  unitPriceThb: number;
  lineTotalThb: number;
}

export interface OemInvoiceSellerSnapshot {
  legalName: string | null;
  displayName: string | null;
  branchLabel: string | null;
  addressLines: string[] | null;
  taxId: string | null;
  phone: string | null;
  /** ตอนออกใบ ร้านจด VAT หรือยัง (ข้อมูลประกอบ — ตัวตัดสินการแสดง VAT คือ vatDisplay ที่แช่แข็งแล้ว) */
  vatRegistered: boolean;
}

/** แถวจาก analytics.v_oem_invoice (ไม่มี created_by/voided_by โดยตั้งใจ) */
export interface OemInvoiceRow {
  id: string;
  shopId: string;
  /** แถว quote ที่ออกใบ ณ ตอนนั้น (ไม่ re-point เมื่อต่อราคา) */
  quoteId: string;
  invoiceNo: string;
  kind: OemInvoiceKind;
  status: OemInvoiceStatus;
  /** ยอดที่ขอชำระครั้งนี้ (รวม VAT แล้วถ้าร้านจด VAT) */
  amountThb: number;
  vatDisplay: OemInvoiceVatDisplay;
  /** null เมื่อ vatDisplay = 'none' (ร้านไม่จด VAT — ห้ามมีคำว่าภาษีบนเอกสาร) */
  vatRate: number | null;
  vatBaseThb: number | null;
  vatAmountThb: number | null;
  issueDate: string;
  dueDate: string;
  /** true เฉพาะใบมัดจำ — หน้าพิมพ์ใช้ OEM_INVOICE_PAY_BEFORE_WORK_TH */
  payBeforeWork: boolean;
  description: string;
  note: string | null;
  sellerSnapshot: OemInvoiceSellerSnapshot;
  paymentLines: string[];
  buyerLegalName: string;
  buyerTaxId: string | null;
  buyerBranchLabel: string | null;
  buyerAddress: OemCustomerAddress | null;
  quoteNoSnapshot: string;
  lines: OemInvoiceLine[];
  piecesSubtotalThb: number;
  nrePriceThb: number;
  discountThb: number;
  grandTotalThb: number;
  depositAmountSnapshotThb: number | null;
  depositPctSnapshot: number | null;
  paidBeforeThb: number;
  balanceAfterThb: number;
  /** เหตุผลที่ยกเลิก — หน้าจอพนักงานเท่านั้น ห้ามเข้า PrintableInvoice */
  voidReason: string | null;
  voidedAt: string | null;
  replacesInvoiceId: string | null;
  createdAt: string;
  // ---- derived สดจาก v_oem_invoice (ไม่ได้เก็บบนตาราง) ----
  /** เลขใบเสนอราคาปัจจุบันของแถวที่ออกใบ */
  quoteNo: string;
  quoteStatus: string;
  dealRootId: string;
  isDealActive: boolean;
  /** แถว active ของดีล (ลิงก์ไปใบที่ใช้งานอยู่) */
  activeQuoteId: string | null;
  dealQuoteNo: string | null;
  dealQuoteStatus: string | null;
  dealGrandTotalThb: number | null;
  dealPaidThb: number | null;
  /** วันยืนราคาของแถว active */
  quoteValidUntil: string | null;
  /** ใบเสนอราคา active หมดอายุแล้ว — ออกใบแจ้งหนี้ได้แต่ต้องเตือนพนักงาน */
  dealQuoteExpired: boolean;
  paymentState: OemInvoicePaymentState;
  /** ยอดดีลเปลี่ยนหลังออกใบ — หน้าพิมพ์ต้องบล็อก (ต้อง void แล้วออกใหม่) */
  isStale: boolean;
  /** เลยกำหนดชำระ (ไม่นับใบมัดจำที่ due = วันออก = "ชำระก่อนเริ่มงาน") */
  isOverdue: boolean;
  /** null จนกว่า 0180 จะผูกใบเสร็จ */
  receiptId: string | null;
  receiptNo: string | null;
  receivedDate: string | null;
}

/** 🔴 ไม่มี field จำนวนเงินโดยตั้งใจ — ห้ามเพิ่ม (DB ไม่มีพารามิเตอร์ยอด; มีเทสต์ล็อก key set) */
export interface IssueInvoiceInput {
  quoteId: string;
  kind: OemInvoiceKind;
  /** YYYY-MM-DD · ไม่ส่ง = ค่าเริ่มตามมติ (มัดจำ = วันออก · คงเหลือ = +7 วัน) · ต้อง >= วันนี้ (ไทย) และไม่เกิน +365 */
  dueDate?: string | null;
  note?: string | null;
  /** ออกแทนใบที่ void แล้วของดีลเดียวกัน */
  replacesInvoiceId?: string | null;
}

export interface VoidInvoiceInput {
  invoiceId: string;
  reason: string;
}

/** ผลของ oem_invoice_issue */
export interface IssuedInvoice {
  id: string;
  invoiceNo: string;
}

export interface SetSellerPaymentLinesInput {
  /** บรรทัดละ 1 ช่องทาง · ส่ง [] = ล้างค่า (ออกใบแจ้งหนี้ไม่ได้จนกว่าจะกรอกใหม่) */
  lines: string[];
}
