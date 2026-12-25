// ดวงสมดุล (ไม่มีธาตุที่ต้องหนุนประจำ): แต่ละวันเติมธาตุ "ตัวกลาง" ตามธาตุที่เข้ามา (กติกา GEM BALANCE รอซินแสตรวจ) · pure
import { EL, type Element, type GemId } from "./rank";
import type { Day, Reading } from "./engine";

const TH_EL: Record<Element, string> = { wood: "ไม้", fire: "ไฟ", earth: "ดิน", metal: "ทอง", water: "น้ำ" };
// role ของก้านฟ้าวันเทียบกับธาตุประจำตัว (0 เดียวกัน · 1 เราส่งออก · 2 เราข่ม · 3 ข่มเรา · 4 หนุนเรา) → ธาตุที่เติม (เทียบกับธาตุประจำตัว)
export const ADD = [1, 4, 0, 4, 1];

export function balanceDay(r: Reading, q: Day): { element: Element; gem: GemId; text: string } | null {
  if (r.useful.length || q.role === undefined) return null;
  const element = EL[(EL.indexOf(r.dayMaster.element) + ADD[q.role]) % 5];
  const today = `ธาตุ${TH_EL[q.stem]}`, add = `ธาตุ${TH_EL[element]}`;
  const text = [
    `วันนี้${today}เข้ามาซึ่งเป็นธาตุเดียวกับคุณ แรงจะล้น เติม${add}ช่วยระบายออกเป็นผลงาน`,
    `วันนี้คุณต้องส่งแรงออกเป็น${today}มาก เติม${add}ช่วยเติมแรงคืน`,
    `วันนี้ต้องออกแรงคุม${today}ที่เข้ามา เติม${add}ซึ่งเป็นธาตุของคุณให้มีแรงพอ`,
    `วันนี้${today}กดธาตุของคุณ เติม${add}เป็นตัวกลางช่วยผ่อนแรงกด`,
    `วันนี้${today}หนุนคุณอยู่แล้ว เติม${add}ช่วยเอาแรงนั้นไปใช้ให้เกิดผล`,
  ][q.role];
  return { element, gem: r.gems.find((g) => g.element === element)!.id, text };
}
