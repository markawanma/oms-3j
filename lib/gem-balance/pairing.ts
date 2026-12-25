// พลอยรายเรื่อง และ "พลอยคู่" เมื่ออยากใส่สีที่ดวงไม่หนุน (กติกา GEM BALANCE รอซินแสตรวจ) · pure
// ใช้ตารางตัวกลางชุดเดียวกับ balance-day.ts · ดวงแข็ง/อ่อน: ธาตุตัวกลางของธาตุที่ไม่หนุน จะเป็นธาตุที่หนุนเสมอ
import { ADD } from "./balance-day";
import { EL, RANK, type Element, type RankedGem, type Sex } from "./rank";
import { TOPIC_ROLE, type TopicId } from "./topics";
import type { Reading } from "./engine";

const role = (r: Reading, e: Element) => (EL.indexOf(e) - EL.indexOf(r.dayMaster.element) + 5) % 5;
const at = (r: Reading, k: number): Element => EL[(EL.indexOf(r.dayMaster.element) + k) % 5];
// r.gems เรียงดีสุดก่อนแล้ว (รวมการเลือกโกเมน/อเมทิสต์ตามเรื่องที่อยากเสริม)
const gemOfElement = (r: Reading, e: Element) => r.gems.find((g) => g.element === e)!;
export const wearable = (g: RankedGem) => RANK[g.status] <= 1;

const HOW = ["ช่วยระบายแรงออก", "ช่วยเติมแรงคืน", "ช่วยให้คุณมีแรงพอรับ", "เป็นตัวกลางช่วยผ่อนแรง", "ช่วยนำแรงไปใช้ให้เกิดผล"];

/** พลอยที่ชอบแต่ดวงไม่หนุน → พลอยที่ควรใส่คู่ · พลอยที่ใส่ได้อยู่แล้ว = null */
export function companion(r: Reading, liked: RankedGem): { gem: RankedGem; how: string } | null {
  if (wearable(liked)) return null;
  const k = role(r, liked.element);
  return { gem: gemOfElement(r, at(r, ADD[k])), how: HOW[k] };
}

/** พลอยของแต่ละเรื่อง: ใช้ธาตุของเรื่องถ้าดวงใส่ได้ ไม่งั้นใช้ธาตุตัวกลาง และคืนพลอยของเรื่องไว้เป็นตัวใส่คู่ */
export function topicGem(r: Reading, topic: TopicId, sex?: Sex): { gem: RankedGem; extra: RankedGem | null } {
  const k = TOPIC_ROLE[topic] ?? (sex ? (sex === "male" ? 2 : 3) : null);
  if (k === null) return { gem: r.gems[0], extra: null };
  const own = gemOfElement(r, at(r, k)), pair = companion(r, own);
  return pair ? { gem: pair.gem, extra: own } : { gem: own, extra: null };
}
