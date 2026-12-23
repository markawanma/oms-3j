// lib/ring-builder/showcase/sets.ts — top3 → 3 ชุดพลอยของแบบแนะนำ · คู่ที่เลือกเอง · อันดับตามเรื่อง (pure)
// แบบแนะนำ: เม็ดบน = พลอยหลักของแบบ · เม็ดล่าง = พลอยเสริมจาก findPair() ตัวเดียวกับหน้าผล quiz
// เลือกเอง: findExactPair() — คู่ตรงใน GEM_QUIZ_PAIRS เท่านั้น · 🔴 ห้ามใช้ findPair ในโหมดเลือกเอง (fallback คืนคู่ที่ไม่มีเม็ดล่าง = สรรพคุณผิดคู่ · Y4)
import { GEM_QUIZ_PAIRS, GEM_QUIZ_STONE_BY_CODE, type GemQuizIntention, type GemQuizPair, type GemQuizStoneCode } from "@/lib/gem-quiz/config";
import { rankGems } from "@/lib/gem-quiz/recommend";
import { findPair } from "@/lib/gem-quiz/result";
import { isStoneCode, type GemTop3, type SlotCode } from "./quiz-link";

export interface ShowcaseSet {
  /** 1..3 = อันดับพลอย (จาก quiz หรือจากเรื่องที่เลือก) */
  index: 1 | 2 | 3;
  top: GemQuizStoneCode;
  bottom: GemQuizStoneCode;
  /** คำอธิบายคู่พลอย (title/th/fit) — ข้อความเดิมของ quiz คำต่อคำ */
  pair: GemQuizPair;
  /** ชุดนี้เป็นคู่เดียวกับแบบอื่น (สลับบน/ล่าง) — เลขแบบที่เจอก่อน */
  sameAsIndex: 1 | 2 | 3 | null;
}

const INDEXES = [1, 2, 3] as const;

export function buildShowcaseSets(top3: GemTop3): ShowcaseSet[] {
  const sets: ShowcaseSet[] = [];
  INDEXES.forEach((index, i) => {
    const top = top3[i];
    const others = top3.filter((c) => c !== top);
    const pair = findPair(top, others);
    const bottom = pair.gems.find((c) => c !== top) ?? pair.gems[0];
    const twin = sets.find((s) => s.pair === pair);
    sets.push({ index, top, bottom, pair, sameAsIndex: twin ? twin.index : null });
  });
  return sets;
}

/** คู่ตรงใน GEM_QUIZ_PAIRS (ไม่สนลำดับบน/ล่าง) · ไม่เจอ / พลอยเดียวกัน = null */
export function findExactPair(a: GemQuizStoneCode, b: GemQuizStoneCode): GemQuizPair | null {
  if (a === b) return null;
  return GEM_QUIZ_PAIRS.find((p) => p.gems.includes(a) && p.gems.includes(b)) ?? null;
}

export type OwnDescription =
  | { kind: "pair"; pair: GemQuizPair }
  /** withCz = อีกเม็ดเป็น CZ ขาว หรือโทแพซขาว (ทั้งคู่ไม่มีคำอธิบาย · คำอธิบายเป็นของพลอยตัวเดียว ไม่ใช่ "ทั้งสองเม็ด") */
  | { kind: "same"; code: GemQuizStoneCode; label: string; keywords: string; withCz?: boolean }
  | { kind: "singles"; top: { label: string; keywords: string }; bottom: { label: string; keywords: string } };

/** ข้อความอธิบายของคู่ที่เลือกเอง — ทุกข้อความมาจาก config (GEM_QUIZ_PAIRS / GEM_QUIZ_STONES) ไม่แต่งความหมายคู่ */
export function describeOwn(top: GemQuizStoneCode, bottom: GemQuizStoneCode): OwnDescription;
/** รับ CZ ขาวด้วย (ไขว้): พลอย + CZ = คำอธิบายพลอยตัวเดียว (withCz) · CZ ทั้งคู่ = null (ไม่มีคำอธิบาย/ความหมาย) · โทแพซขาวยังไม่มีคำอธิบายที่เจ้าของยืนยัน จึงปฏิบัติเหมือนกัน */
export function describeOwn(top: SlotCode, bottom: SlotCode): OwnDescription | null;
export function describeOwn(top: SlotCode, bottom: SlotCode): OwnDescription | null {
  if (!isStoneCode(top) || !isStoneCode(bottom)) {
    const stone = isStoneCode(top) ? top : isStoneCode(bottom) ? bottom : null;
    if (!stone) return null;
    const st = GEM_QUIZ_STONE_BY_CODE[stone];
    return { kind: "same", code: stone, label: st.labelTh, keywords: st.keywords, withCz: true };
  }
  const t = GEM_QUIZ_STONE_BY_CODE[top];
  const b = GEM_QUIZ_STONE_BY_CODE[bottom];
  if (top === bottom) return { kind: "same", code: top, label: t.labelTh, keywords: t.keywords };
  const pair = findExactPair(top, bottom);
  if (pair) return { kind: "pair", pair };
  return { kind: "singles", top: { label: t.labelTh, keywords: t.keywords }, bottom: { label: b.labelTh, keywords: b.keywords } };
}

/** อันดับ 1–3 ตามเรื่องที่เลือกล้วน (คำตอบอื่นว่าง) — ใช้เมื่อไม่มีตาราง t (ลิงก์ `i` เดี่ยว / ลิงก์ g เดิมที่กดเปลี่ยนเรื่อง) */
export function intentionOnlyTop3(intention: GemQuizIntention): GemTop3 {
  const ranked = rankGems({ birthDay: "", intention, feeling: "", likedStoneCodes: [] });
  return [ranked[0].code, ranked[1].code, ranked[2].code];
}

/** ชื่อไทยของพลอย (ใช้ทั้งหน้าจอและข้อความ LINE) */
export function stoneLabel(code: GemQuizStoneCode): string {
  return GEM_QUIZ_STONE_BY_CODE[code].labelTh;
}

export type OwnSlotsDescription =
  /** withCz = ยังมีเม็ด CZ ขาวปน (คำอธิบายเป็นของพลอยตัวเดียว ไม่ใช่ "ทุกเม็ด") */
  | { kind: "same"; code: GemQuizStoneCode; label: string; keywords: string; withCz: boolean }
  | { kind: "pair"; pair: GemQuizPair }
  | { kind: "list"; items: { label: string; keywords: string }[] };

/**
 * คำอธิบายพลอยของโหมดรายเม็ด (D1.2a A6) — ข้อความมาจาก config ทั้งหมด ไม่แต่งความหมายเอง
 * 1 ชนิด = same · พอดี 2 ชนิดที่มีคู่ใน GEM_QUIZ_PAIRS = pair (ไม่สนลำดับ/จำนวนเม็ด) · นอกนั้น = รายชนิดตามลำดับซ้าย→ขวาที่เจอก่อน
 */
export function describeOwnSlots(codes: readonly SlotCode[]): OwnSlotsDescription | null {
  if (codes.length === 0) return null;
  // โทแพซขาวยังไม่มีคำอธิบาย (ไม่แต่งเอง) · CZ ขาวไม่มีความหมาย/ความเชื่อ — ไม่นับเป็นชนิดพลอย (โกเมน+CZ = คำอธิบายโกเมนตัวเดียว · CZ ล้วน = null)
  const stones = codes.filter(isStoneCode);
  const withCz = stones.length !== codes.length;
  const kinds = [...new Set(stones)];
  if (kinds.length === 0) return null;
  if (kinds.length === 1) {
    const s = GEM_QUIZ_STONE_BY_CODE[kinds[0]];
    return { kind: "same", code: kinds[0], label: s.labelTh, keywords: s.keywords, withCz };
  }
  if (kinds.length === 2) {
    const pair = findExactPair(kinds[0], kinds[1]);
    if (pair) return { kind: "pair", pair };
  }
  return { kind: "list", items: kinds.map((c) => ({ label: GEM_QUIZ_STONE_BY_CODE[c].labelTh, keywords: GEM_QUIZ_STONE_BY_CODE[c].keywords })) };
}
