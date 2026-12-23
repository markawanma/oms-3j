// lib/ring-builder/showcase/quiz-link.ts — สัญญา URL ของหน้าแหวน (§9.1 D1.1 · §4 D1.2) + ตัว parse/สร้างลิงก์ (pure)
// 🔴 หน้าอ่านแค่ 7 key: g (D1 เดิม) · t · i · q · c · d · r (แบบแหวน) — ?price= ?size= ?design= ไม่มีผล (X2)
// r = id แบบแหวน (whitelist ใน designs.ts) + ต้องอยู่ใน catalog (แบบที่เปิดอยู่ · D2 P2) · ไม่มี/ผิด/ปิด = แบบเริ่มต้นของ catalog (เจ้าของตั้ง) · เขียนลง URL ทุกแบบเมื่อมี ring (รวมเม็ดเดี่ยว) และต่อท้ายสุด · CTA quiz ไม่ส่ง ring จึงไม่มี r
// ⚠️ ลิงก์ไขว้เก่าที่ไม่มี r (รวม c=<รหัสเต็ม>.<รหัสเต็ม>) จะเปิดเม็ดเดี่ยว: c ของไขว้ parse เป็น ownSlots ของเม็ดเดี่ยวไม่ได้ (ต้องมี 1 รหัสอักษรเดียว) → ถูกทิ้ง ได้ชุดพลอยตามเรื่อง/ชุด 1 · ไม่ throw · ราคา/พลอยเป็นของที่ valid เสมอ
// 🔴 ทุก key ตรวจแยกกัน ผิดรูป = ถือว่าไม่มี key นั้น ไม่ throw (X1/Y1) · ไม่มีค่าดิบจาก URL ไปถึง DOM/LINE — ค่าที่ผ่านคือรหัสใน whitelist เท่านั้น
// 🔴 t = ตารางอันดับ 6 เรื่อง — ไม่มีคำตอบดิบ แต่ย้อนอนุมานได้: วันเกิด 38% · feeling 44% · liked[0] 62% · ครบทั้งชุด 12.6% (security D1.1 17 พ.ย. 69: รับได้เพราะไม่ผูกตัวตน · เจ้าของต้องรับทราบก่อน production · ทางลดใน D2 = เก็บตารางใน sessionStorage)
// q = เรื่องที่ตอบใน quiz (BUG-1) — t เก็บใน URL เสมอเมื่อมีตาราง · ป้าย "จากแบบทดสอบ" = มี t และ i === q
import { GEM_QUIZ_STONE_CODES, type GemQuizIntention, type GemQuizStoneCode } from "@/lib/gem-quiz/config";
import {
  SHOWCASE_PARAM_ANSWERED,
  SHOWCASE_PARAM_DESIGN,
  SHOWCASE_PARAM_INTENTION,
  SHOWCASE_PARAM_KEY,
  SHOWCASE_PARAM_MAX_LEN,
  SHOWCASE_PARAM_OWN,
  SHOWCASE_PARAM_RING,
  SHOWCASE_PARAM_TABLE,
  SHOWCASE_PATH,
  SHOWCASE_SET_COUNT,
} from "./config";
import { WHITE_TOPAZ } from "../config";
import { isCatalogDesignId, type ShowcaseCatalog } from "./catalog";
import { findShowcaseSpec, isShowcaseDesignId, seedFromPair, type ShowcaseDesignId } from "./designs";

export type GemTop3 = readonly [GemQuizStoneCode, GemQuizStoneCode, GemQuizStoneCode];
export type IntentionTable = Readonly<Record<GemQuizIntention, GemTop3>>;
/** พลอยเลือกเองของแบบไขว้ (บน/ล่าง) — พลอย 5 ชนิด หรือ CZ ขาว ("cz") */
export interface OwnGems {
  readonly top: SlotCode;
  readonly bottom: SlotCode;
}
export type DesignParam = 1 | 2 | 3 | "own";

/** ลำดับ 6 เรื่อง = ลำดับตัวเลือกใน GEM_QUIZ_QUESTIONS (test ล็อก) — ลำดับนี้คือรูปแบบของ `t` */
export const INTENTION_CODES: readonly GemQuizIntention[] = ["love", "wealth", "career", "confidence", "calm", "renewal"];

/** รหัสย่อ 1 ตัวอักษรของพลอยใน `t` — g=garnet a=amethyst c=citrine p=peridot b=blue_topaz */
export const STONE_LETTER: Readonly<Record<GemQuizStoneCode, string>> = {
  garnet: "g",
  amethyst: "a",
  citrine: "c",
  peridot: "p",
  blue_topaz: "b",
};
const LETTER_STONE: ReadonlyMap<string, GemQuizStoneCode> = new Map(
  (Object.entries(STONE_LETTER) as [GemQuizStoneCode, string][]).map(([code, letter]) => [letter, code])
);

/**
 * ตัวเลือกต่อเม็ดในโหมดรายเม็ด (own-cz) = พลอย 5 ชนิด, โทแพซขาว (อักษร `w`) หรือ CZ ขาว ("cz" · อักษร `z`)
 * ใช้กับ `c` — แบบแถว = ตัวอักษร (gacpbwz) · แบบไขว้ = รหัสเต็ม (garnet / cz) · `t` / `g` ไม่รับ CZ/โทแพซขาว (whitelist เดิม gacpb)
 */
export type SlotCode = GemQuizStoneCode | typeof WHITE_TOPAZ.code | "cz";
export const CZ_SLOT = "cz" as const;
export const CZ_SLOT_LETTER = "z";

export function isSlotCode(code: unknown): code is SlotCode {
  return code === CZ_SLOT || code === WHITE_TOPAZ.code || isStoneCode(code);
}

/** รหัสเม็ด → ตัวอักษรใน URL (gacpbwz) */
export function slotLetter(code: SlotCode): string {
  if (code === CZ_SLOT) return CZ_SLOT_LETTER;
  return code === WHITE_TOPAZ.code ? WHITE_TOPAZ.letter : STONE_LETTER[code];
}

/** ตัวอักษรใน URL → รหัสเม็ด · นอก whitelist = undefined */
function letterSlot(letter: string): SlotCode | undefined {
  if (letter === CZ_SLOT_LETTER) return CZ_SLOT;
  return letter === WHITE_TOPAZ.letter ? WHITE_TOPAZ.code : LETTER_STONE.get(letter);
}

const TABLE_RE = /^[gacpb]{3}(\.[gacpb]{3}){5}$/;

export function isStoneCode(code: unknown): code is GemQuizStoneCode {
  // includes() เทียบค่าตรงๆ ไม่เดินโซ่ prototype ("constructor"/"__proto__" ไม่ผ่าน)
  return typeof code === "string" && (GEM_QUIZ_STONE_CODES as readonly string[]).includes(code);
}

export function isIntentionCode(code: unknown): code is GemQuizIntention {
  return typeof code === "string" && (INTENTION_CODES as readonly string[]).includes(code);
}

/** รับค่าดิบจาก searchParams (string | string[] | undefined | อะไรก็ได้) → top3 หรือ null · ไม่ throw (param `g` ของ D1) */
export function parseGemParam(raw: unknown): GemTop3 | null {
  if (typeof raw !== "string") return null; // array / undefined / อื่นๆ
  if (raw.length === 0 || raw.length > SHOWCASE_PARAM_MAX_LEN) return null;
  const parts = raw.split(".");
  if (parts.length !== SHOWCASE_SET_COUNT) return null;
  const codes: GemQuizStoneCode[] = [];
  for (const part of parts) {
    if (!isStoneCode(part)) return null;
    if (codes.includes(part)) return null; // ซ้ำ
    codes.push(part);
  }
  return [codes[0], codes[1], codes[2]];
}

/** `t` — 6 กลุ่ม × 3 ตัวอักษร (gacpb) ไม่ซ้ำในกลุ่ม เรียงตาม INTENTION_CODES · ผิดรูป = null */
export function parseTableParam(raw: unknown): IntentionTable | null {
  if (typeof raw !== "string" || raw.length > SHOWCASE_PARAM_MAX_LEN || !TABLE_RE.test(raw)) return null;
  const groups = raw.split(".");
  const entries: [GemQuizIntention, GemTop3][] = [];
  for (let i = 0; i < INTENTION_CODES.length; i++) {
    const letters = groups[i].split("");
    if (new Set(letters).size !== 3) return null; // ซ้ำในกลุ่ม
    const codes = letters.map((l) => LETTER_STONE.get(l));
    if (!codes[0] || !codes[1] || !codes[2]) return null;
    entries.push([INTENTION_CODES[i], [codes[0], codes[1], codes[2]]]);
  }
  return Object.fromEntries(entries) as IntentionTable;
}

/** `i` — 1 ใน 6 รหัส intention */
export function parseIntentionParam(raw: unknown): GemQuizIntention | null {
  return typeof raw === "string" && raw.length <= SHOWCASE_PARAM_MAX_LEN && isIntentionCode(raw) ? raw : null;
}

/**
 * `c` ของไขว้ — `<บน>.<ล่าง>` รหัสเต็ม 2 ตัว: พลอย 5 ชนิด, `white_topaz` หรือ `cz` (CZ ขาว) ซ้ำกันได้ · ชนิดนอก whitelist / เม็ดเดียว / 3 เม็ด = null
 * `cz` ไม่ชนลิงก์เดิม: ก่อนหน้านี้ `cz` ถูกปฏิเสธ (null) เสมอ ไม่มีลิงก์ที่แชร์ไปแล้วใช้ค่านี้ · ลิงก์เดิม (พลอยล้วน) parse/สร้างได้ byte เดิม
 */
export function parseOwnParam(raw: unknown): OwnGems | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > SHOWCASE_PARAM_MAX_LEN) return null;
  const parts = raw.split(".");
  if (parts.length !== 2) return null;
  const [top, bottom] = parts;
  return isSlotCode(top) && isSlotCode(bottom) ? { top, bottom } : null;
}

/** จำนวนเม็ดของแบบแถว (null = ไขว้/id ผิด) */
function rowStoneCount(ring: unknown): number | null {
  const d = findShowcaseSpec(ring);
  return d && d.layout.kind === "row" ? d.layout.stoneCount : null;
}

/**
 * `c` ของแบบแถว (D1.2a) — รหัส 1 ตัวอักษร (gacpbwz · w = โทแพซขาว · z = CZ ขาว) ต่อเม็ด ซ้าย→ขวา คั่น `.` · ยาว = จำนวนเม็ดของแบบเป๊ะ
 * ตัวอักษรเดียว = เติมทุกเม็ดของแบบ (ลิงก์จากผลดวง `?c=<อักษร>&d=own&r=solitaire` — ถ้า solitaire ถูกปิด พลอยยังอยู่บนแบบเริ่มต้น)
 * ข้อยกเว้น: ยาว 2 (ลิงก์ preview D1.2 · รหัสเต็มหรือตัวอักษร) → ขยาย (เฉพาะแบบ ≥ 3 เม็ด — เม็ดเดี่ยวไม่เคยมีลิงก์แบบนี้ · D1.3 Z14) เม็ดกลาง = ตัวแรก ที่เหลือ = ตัวที่สอง
 * ไขว้ / จำนวนอื่น / รหัสนอก whitelist / ตัวพิมพ์ใหญ่ / ยาวเกิน 64 / ไม่ใช่ string = null (ถือว่ายังไม่เลือก · ไม่ throw)
 */
export function parseOwnSlotsParam(raw: unknown, ring: unknown): SlotCode[] | null {
  const n = rowStoneCount(ring);
  if (n === null || typeof raw !== "string" || raw.length === 0 || raw.length > SHOWCASE_PARAM_MAX_LEN) return null;
  const parts = raw.split(".");
  if (parts.length === n) {
    const out: SlotCode[] = [];
    for (const p of parts) {
      const code = letterSlot(p);
      if (!code) return null;
      out.push(code);
    }
    return out;
  }
  if (parts.length === 1) {
    const code = letterSlot(parts[0]);
    return code ? Array.from({ length: n }, () => code) : null;
  }
  if (parts.length === 2 && n >= 3) {
    const [a, b] = parts.map((p) => (isStoneCode(p) ? p : LETTER_STONE.get(p)));
    return a && b ? seedFromPair(n, a, b) : null;
  }
  return null;
}

/** `c` อักษรเดียวบนแบบไขว้ = บน=ล่าง (แบบแถวจัดการใน parseOwnSlotsParam) */
function singleLetterPair(raw: unknown, ring: unknown): OwnGems | null {
  if (typeof raw !== "string" || findShowcaseSpec(ring)?.layout.kind !== "bypass") return null;
  const code = letterSlot(raw);
  return code ? { top: code, bottom: code } : null;
}

/** `d` — 1/2/3/own */
export function parseDesignParam(raw: unknown): DesignParam | null {
  switch (raw) {
    case "1":
      return 1;
    case "2":
      return 2;
    case "3":
      return 3;
    case "own":
      return "own";
    default:
      return null;
  }
}

/**
 * `r` — แบบแหวน (D1.2) · ต้องเป็น string ยาว ≤ 64 และอยู่ใน whitelist เป๊ะ (ตัวพิมพ์เล็ก ไม่ตัดช่องว่าง)
 * array (key ซ้ำ) / `__proto__` / `constructor` / HTML / ตัวพิมพ์ใหญ่ = null · ไม่ throw (Z1) — ผู้เรียก fallback เป็นไขว้
 */
export function parseDesignIdParam(raw: unknown): ShowcaseDesignId | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > SHOWCASE_PARAM_MAX_LEN) return null;
  return isShowcaseDesignId(raw) ? raw : null;
}

export interface ShowcaseParams {
  /** `g` (ลิงก์ D1 เดิม) */
  top3: GemTop3 | null;
  /** `t` — ใช้ได้เฉพาะเมื่อ `i` ผ่านด้วย (ไม่งั้นเป็น null) */
  table: IntentionTable | null;
  intention: GemQuizIntention | null;
  /** `q` — เรื่องที่ตอบใน quiz · ใช้ได้เมื่อมี t · ไม่มี/ผิดรูป = null (ผู้ใช้ถือ q = i ตอนโหลดแรก) */
  answered: GemQuizIntention | null;
  own: OwnGems | null;
  /** `c` ของแบบแถว (D1.2a) — N รหัสซ้าย→ขวา · แบบไขว้ = null เสมอ (ไขว้ใช้ `own`) */
  ownSlots: SlotCode[] | null;
  design: DesignParam | null;
  /** `r` — แบบแหวน · ต้องอยู่ใน catalog (เปิดอยู่) · ไม่มี/ผิด/ปิด = แบบเริ่มต้นของ catalog (ที่เจ้าของตั้ง) */
  ring: ShowcaseDesignId;
  /** มี `r` มาแต่ใช้ไม่ได้ (ปิด/ไม่รู้จัก/ผิดรูป) → ตกไปแบบเริ่มต้น · UI แจ้งบรรทัดเดียว (ไม่เอ่ยชื่อ/ราคาแบบที่ปิด) · ไม่มี r เลย = false */
  ringUnavailable: boolean;
}

/** params ว่าง (เข้าตรง) ของ catalog นั้น — แบบเริ่มต้นตาม catalog */
export function emptyShowcaseParams(catalog: ShowcaseCatalog): ShowcaseParams {
  return { top3: null, table: null, intention: null, answered: null, own: null, ownSlots: null, design: null, ring: catalog.defaultId, ringUnavailable: false };
}

/** อ่านเฉพาะ 7 key ของ searchParams (ไม่แตะ key อื่นเลย) · r ตรวจกับ catalog (D2 P2) */
export function readShowcaseParams(searchParams: Readonly<Record<string, unknown>>, catalog: ShowcaseCatalog): ShowcaseParams {
  const intention = parseIntentionParam(searchParams[SHOWCASE_PARAM_INTENTION]);
  const table = parseTableParam(searchParams[SHOWCASE_PARAM_TABLE]);
  const rawRing = searchParams[SHOWCASE_PARAM_RING]; // อ่านครั้งเดียว
  const parsedRing = parseDesignIdParam(rawRing);
  const ringOk = parsedRing !== null && isCatalogDesignId(catalog, parsedRing);
  const ring: ShowcaseDesignId = ringOk ? parsedRing : catalog.defaultId;
  const rawOwn = searchParams[SHOWCASE_PARAM_OWN]; // อ่านครั้งเดียว (ไม่แตะ key ซ้ำ)
  return {
    top3: parseGemParam(searchParams[SHOWCASE_PARAM_KEY]),
    table: intention ? table : null,
    intention,
    answered: intention && table ? parseIntentionParam(searchParams[SHOWCASE_PARAM_ANSWERED]) : null,
    own: parseOwnParam(rawOwn) ?? singleLetterPair(rawOwn, ring),
    ownSlots: parseOwnSlotsParam(rawOwn, ring),
    design: parseDesignParam(searchParams[SHOWCASE_PARAM_DESIGN]),
    ring,
    ringUnavailable: rawRing !== undefined && !ringOk,
  };
}

function isTop3(v: unknown): v is GemTop3 {
  return Array.isArray(v) && v.length === 3 && v.every(isStoneCode) && new Set(v).size === 3;
}

/** ตารางถูกต้องทั้ง 6 เรื่อง (อ่านแบบไม่เดินโซ่ prototype) */
function isCompleteTable(table: unknown): table is IntentionTable {
  if (typeof table !== "object" || table === null) return false;
  return INTENTION_CODES.every((code) => Object.prototype.hasOwnProperty.call(table, code) && isTop3((table as Record<string, unknown>)[code]));
}

function encodeTable(table: IntentionTable): string {
  return INTENTION_CODES.map((code) => table[code].map((s) => STONE_LETTER[s]).join("")).join(".");
}

export interface ShowcaseUrlState {
  /** ตารางจาก quiz — เก็บใน URL เสมอเมื่อมี (reload/แชร์ได้อันดับชุดเดิม) */
  table: IntentionTable | null;
  intention: GemQuizIntention | null;
  /** เรื่องที่ตอบใน quiz → `q` (เขียนเมื่อมี t) */
  answered?: GemQuizIntention | null;
  /** `g` เดิม — ใส่ได้เฉพาะตอนยังไม่เลือกเรื่อง */
  legacyTop3: GemTop3 | null;
  own: OwnGems | null;
  /** D1.2a: สีรายเม็ดของแบบแถว (ซ้าย→ขวา) — ใช้เมื่อ `ring` เป็นแบบแถวและจำนวนตรงเท่านั้น · ลำดับก่อน `own` */
  ownSlots?: readonly SlotCode[] | null;
  active: "rec" | "own";
  recIndex: 1 | 2 | 3;
  /** แบบแหวน (`r`) — ไม่ใส่ = ไม่เขียน key (แบบเริ่มต้น) · ใส่แบบไหนก็เขียน r เสมอ */
  ring?: ShowcaseDesignId;
}

/**
 * ประกอบ path + query ของหน้า — ที่เดียวที่เขียน URL (history.replaceState / CTA ใช้ฟังก์ชันนี้)
 * ประกอบจากรหัสที่ตรวจแล้วเท่านั้น: ค่าที่ผิดรูปถูกข้าม ไม่ถูกเขียนลง URL (ไม่ต้อง encode เพราะ [a-z_.] ล้วน)
 */
export function buildShowcaseUrl(state: ShowcaseUrlState): string {
  const parts: string[] = [];
  const intention = isIntentionCode(state.intention) ? state.intention : null;
  const hasTable = intention !== null && isCompleteTable(state.table);
  if (hasTable) parts.push(`${SHOWCASE_PARAM_TABLE}=${encodeTable(state.table as IntentionTable)}`);
  if (intention) parts.push(`${SHOWCASE_PARAM_INTENTION}=${intention}`);
  if (hasTable && isIntentionCode(state.answered)) parts.push(`${SHOWCASE_PARAM_ANSWERED}=${state.answered}`);
  if (!intention && isTop3(state.legacyTop3)) parts.push(`${SHOWCASE_PARAM_KEY}=${state.legacyTop3.join(".")}`);
  const rowN = rowStoneCount(state.ring);
  const slotsOk = rowN !== null && Array.isArray(state.ownSlots) && state.ownSlots.length === rowN && state.ownSlots.every(isSlotCode);
  if (slotsOk) {
    parts.push(`${SHOWCASE_PARAM_OWN}=${(state.ownSlots as readonly SlotCode[]).map(slotLetter).join(".")}`);
  } else if (state.own && isSlotCode(state.own.top) && isSlotCode(state.own.bottom)) {
    parts.push(`${SHOWCASE_PARAM_OWN}=${state.own.top}.${state.own.bottom}`);
  }
  if (state.active === "own") parts.push(`${SHOWCASE_PARAM_DESIGN}=own`);
  else if (state.recIndex === 2 || state.recIndex === 3) parts.push(`${SHOWCASE_PARAM_DESIGN}=${state.recIndex}`);
  // r ต่อท้ายสุดเสมอ + เขียนทุกแบบที่ผ่าน whitelist (รวมเม็ดเดี่ยว · คำสั่ง TL 1 ธ.ค. 69) → ลิงก์ที่แชร์/reload เปิดแบบเดิมแม้ default เปลี่ยนอีก · ไม่ส่ง ring (เช่น CTA quiz) = ไม่เขียน r = แบบเริ่มต้น
  if (isShowcaseDesignId(state.ring)) parts.push(`${SHOWCASE_PARAM_RING}=${state.ring}`);
  return parts.length === 0 ? SHOWCASE_PATH : `${SHOWCASE_PATH}?${parts.join("&")}`;
}

/** href ของ CTA บนหน้าผล quiz — `?t=<ตาราง 6 เรื่อง>&i=<เรื่องที่ตอบ>&q=<เรื่องที่ตอบ>` (เลิกส่ง g) · ตารางผิดรูป = ถอด t เหลือ i (ตกเป็นอันดับตามเรื่องล้วน ไม่อ้าง quiz) */
export function buildShowcaseHref(input: { intention: GemQuizIntention; table: IntentionTable }): string {
  return buildShowcaseUrl({
    table: input.table,
    intention: input.intention,
    answered: input.intention,
    legacyTop3: null,
    own: null,
    active: "rec",
    recIndex: 1,
  });
}
