// ข้อความและป้ายของ GEM BALANCE (จาก app.js ของต้นแบบ) · pure ไม่ import lunar
import { STONE_LETTER } from "@/lib/ring-builder/showcase/quiz-link";
import type { Day, Reading } from "./engine";
import { EL, GEMS, GOAL, type Element, type GemId, type Goal, type Level, type RankedGem, type Status } from "./rank";
import type { Input } from "./saved";

export const TH: Record<Element, string> = { wood: "ไม้", fire: "ไฟ", earth: "ดิน", metal: "ทอง", water: "น้ำ" };
export const EN: Record<Element, string> = { wood: "Wood", fire: "Fire", earth: "Earth", metal: "Metal", water: "Water" };
export const HAN: Record<Element, string> = { wood: "木", fire: "火", earth: "土", metal: "金", water: "水" };
/** สีตัวอักษรของธาตุ เข้มกว่า ECOL เพื่อให้อ่านบนพื้นขาวได้ (>= 4.5:1) */
export const INK: Record<Element, string> = { wood: "#3F6B1C", fire: "#A82F1A", earth: "#7A5608", metal: "#52626B", water: "#1D5E8C" };
export const ECOL: Record<Element, string> = { wood: "#5E8C31", fire: "#C23B22", earth: "#B98312", metal: "#8B98A0", water: "#2C78B0" };
export const GEM_COLOR: Record<GemId, string> = { peridot: "#8DB62F", garnet: "#A3162B", amethyst: "#8A55BF", citrine: "#E8A91E", white_topaz: "#DDE7EC", blue_topaz: "#3E9BD6" };
export const MONTHS = "มกราคม กุมภาพันธ์ มีนาคม เมษายน พฤษภาคม มิถุนายน กรกฎาคม สิงหาคม กันยายน ตุลาคม พฤศจิกายน ธันวาคม".split(" ");
export const GOALS: ReadonlyArray<readonly [Goal, string]> = [["balance", "สมดุลโดยรวม"], ["love", "ความรัก"], ["wealth", "การเงิน"], ["career", "การงาน"], ["expression", "การสื่อสาร"], ["learning", "การเรียนรู้"], ["confidence", "ความมั่นใจ กล้าลงมือ"], ["focus", "สติและสมาธิ"]];
export const GOAL_NAME = Object.fromEntries(GOALS) as Record<Goal, string>;
export const STEM_CHARS = "甲乙丙丁戊己庚辛壬癸";
export const BRANCH_CHARS = "子丑寅卯辰巳午未申酉戌亥";
export const ANIMALS = "ชวด ฉลู ขาล เถาะ มะโรง มะเส็ง มะเมีย มะแม วอก ระกา จอ กุน".split(" ");
export const STATUS: Record<Status, string> = { recommended: "แนะนำ", suitable: "เหมาะ", caution: "ใส่คู่ได้", not_recommended: "ใส่คู่ได้" };
export const LEVEL: Record<Level, string> = { strong: "แข็ง", balanced: "สมดุล", weak: "อ่อน" };
export const CONFIDENCE = { high: "สูง", medium: "ปานกลาง", low: "ต่ำ" } as const;
// Traditional image of each Day Master stem
export const STEM_IMAGE = ["ต้นไม้ใหญ่", "ไม้เลื้อยและดอกไม้", "ดวงอาทิตย์", "แสงเทียน", "ภูเขา", "ดินเพาะปลูก", "โลหะดิบ", "อัญมณี", "มหาสมุทร", "สายฝน"];
export const DAY_LABEL = { support: "หนุน", careful: "ชง", normal: "" } as const;
export const DAY_BADGE = { support: "วันหนุน", careful: "วันชง", normal: "วันปกติ" } as const;
const ROLE = ["ตัวเอง เพื่อน และคนรอบตัว", "การสื่อสารและการแสดงออก", "การเงินและทรัพยากร", "การงานและความรับผิดชอบ", "การเรียนรู้และผู้สนับสนุน"];

/** บรรทัดสรุปพลอยอันดับต้น (ครบ 6 = ไม่มีเม็ดเฉพาะ) */
export function bestGemsText(top: readonly GemId[]): string {
  if (top.length === 6) return "เข้ากับดวงคุณเท่ากันทุกชนิด";
  return `${top.length > 1 ? "เข้ากับดวงคุณเท่ากัน" : "เข้ากับดวงคุณที่สุด"}: ${top.map((id) => GEMS.find((g) => g.id === id)!.th).join(" ")}`;
}

export const pad2 = (n: number) => String(n).padStart(2, "0");
export const when = (i: Input) => `${i.d} ${MONTHS[i.m! - 1]} ${i.y! + 543} ${i.hh === null ? "(ไม่ทราบเวลา)" : `เวลา ${pad2(i.hh)}:${pad2(i.mm!)} น.`} ${i.pv}`;

// ปุ่มเลือกแบบแหวน (design: ?c=<อักษร>&d=own&r=solitaire) — 5 ชนิดใช้อักษรเดียวกับ ring-builder
// โทแพซขาว = "w" ตาม design · parser ของ ring-builder จะรับเมื่องานเพิ่มโทแพซขาว (อีก worktree) merge แล้ว
const RING_LETTER: Record<GemId, string> = { ...STONE_LETTER, white_topaz: "w" };
export const ringHref = (id: GemId) => `/ring-builder?c=${RING_LETTER[id]}&d=own&r=solitaire`;

export function why(g: RankedGem, r: Reading, goal: Goal): string {
  const e = TH[g.element], me = TH[r.dayMaster.element], out: string[] = [];
  const lv = r.strength.level, fit = g.why.some((w) => w.startsWith("supports"));
  if (lv === "balanced") out.push(`ดวงนี้ธาตุ${me}ค่อนข้างสมดุล ไม่มีธาตุที่ต้องเน้นเป็นพิเศษ`);
  else if (fit) out.push(lv === "weak" ? (g.element === r.dayMaster.element ? `เป็นธาตุเดียวกับคุณ ช่วยหนุนธาตุ${me}ที่อ่อนอยู่` : `ธาตุ${e}เป็นตัวให้กำเนิดธาตุ${me} ช่วยหนุนธาตุของคุณที่อ่อนอยู่`) : `ธาตุ${e}ช่วยถ่ายเทแรงของธาตุ${me}ที่แข็งอยู่แล้วให้สมดุลขึ้น`);
  else out.push(lv === "weak" ? `ธาตุ${e}ดึงแรงออกจากธาตุ${me}ของคุณที่อ่อนอยู่` : `ธาตุ${e}ยิ่งเพิ่มแรงให้ธาตุ${me}ที่แข็งอยู่แล้ว`);
  const but = lv !== "balanced" && !fit ? "แม้จะ" : "";
  if (g.why.includes("season")) out.push(`${but}เข้ากับเดือนเกิดของคุณซึ่งเป็นฤดู${r.climate === "fire" ? "หนาว ธาตุไฟให้ความอุ่น" : "ร้อน ธาตุน้ำให้ความเย็น"}`);
  if (g.why.includes("goal")) out.push(`${but}ตรงกับเรื่อง${GOAL_NAME[goal]}ที่คุณเลือก`);
  if (g.lead && (g.status === "recommended" || g.status === "suitable")) out.push(g.id === "garnet" ? `ในธาตุไฟด้วยกัน โกเมนเป็นไฟเชิงรุก (หยาง) เข้ากับเรื่อง${GOAL_NAME[goal]}มากกว่าอเมทิสต์` : `ในธาตุไฟด้วยกัน อเมทิสต์เป็นไฟนุ่มนวล (หยิน) เข้ากับเรื่อง${GOAL_NAME[goal]}มากกว่าโกเมน`);
  if (g.id === "white_topaz") out.push("มี CZ ขาวเป็นอีกตัวเลือก ซึ่งไม่ใช่พลอยธรรมชาติ");
  return out.join(" · ");
}

// One line on what the chosen goal does to THIS chart, so a status that does not move is not a surprise.
export function goalNote(r: Reading, goal: Goal): string {
  if (goal === "balance") return "ดูจากความสมดุลของดวงอย่างเดียว ไม่เน้นเรื่องใด";
  const e = r.goalElement;
  if (!e) return `เรื่อง${GOAL_NAME[goal]}ช่วยเลือกระหว่างโกเมนกับอเมทิสต์เท่านั้น สถานะของพลอยไม่เปลี่ยน`;
  const g = r.gems.find((x) => x.element === e)!, head = `สำหรับดวงของคุณ เรื่อง${GOAL_NAME[goal]}ตรงกับธาตุ${TH[e]}`;
  if (g.status === "caution") return `${head} แต่ธาตุนี้ไม่ใช่ธาตุที่หนุนดวงคุณ จึงแนะนำให้ใส่คู่กับพลอยอีกเม็ด`;
  return r.useful.includes(e) ? `${head} ซึ่งเป็นธาตุที่หนุนดวงคุณอยู่แล้ว` : `${head} ดวงคุณสมดุลอยู่แล้ว จึงเลือกตามเรื่องนี้ได้`;
}

/** คำอธิบายธาตุที่ควรส่งเสริม (ok) / ควรระวัง */
export function elementAdvice(r: Reading, goal: Goal, e: Element, ok: boolean): string {
  const me = TH[r.dayMaster.element];
  const d = (EL.indexOf(e) - EL.indexOf(r.dayMaster.element) + 5) % 5;
  const base = ok
    ? [`ธาตุเดียวกัน ช่วยเพิ่มกำลังให้ธาตุ${me}`, `ช่วยระบายพลังธาตุ${me}ที่มีมาก`, `ช่วยใช้พลังธาตุ${me}ที่มีมาก`, `ช่วยควบคุมธาตุ${me}ที่มีมาก`, `ให้กำเนิดธาตุ${me} ช่วยเติมกำลัง`]
    : [`ธาตุ${me}มีมากแล้ว ไม่จำเป็นต้องเพิ่ม`, `ดึงกำลังออกจากธาตุ${me}ที่อ่อนอยู่`, `ทำให้ธาตุ${me}ที่อ่อนอยู่ต้องออกแรง`, `กดธาตุ${me}ที่อ่อนอยู่`, `ยิ่งเติมกำลังให้ธาตุ${me}ที่มีมากแล้ว`];
  const but = ok ? "" : "แม้จะ";
  return base[d] + (e === r.climate ? ` · ${but}เข้ากับฤดูเกิด` : "") + (e === r.goalElement ? ` · ${but}ตรงกับเรื่อง${GOAL_NAME[goal]}` : "");
}

/** ธาตุตามฤดูก่อน แล้วธาตุของเรื่อง */
export const sortElements = (r: Reading, a: readonly Element[]) =>
  a.slice().sort((x, y) => Number(y === r.climate) - Number(x === r.climate) || Number(y === r.goalElement) - Number(x === r.goalElement));

export function confidenceNotes(r: Reading, unknownTime: boolean): string[] {
  const s = r.strength, notes: string[] = [];
  if (unknownTime) notes.push(`ไม่ทราบเวลาเกิด จึงลองคำนวณครบ 12 ยาม ได้ระดับ "${LEVEL[s.level]}" ตรงกัน ${r.hoursAgree} ยาม`);
  if (r.pillars.nearHourBoundary) notes.push("เวลาเกิดอยู่ใกล้รอยต่อยาม ถ้าเวลาคลาดไปเล็กน้อย ผลอาจเปลี่ยน");
  if (s.special) notes.push("ธาตุในดวงนี้เอียงไปทางเดียวมาก อาจเป็นโครงดวงพิเศษ ควรให้ผู้รู้ช่วยดู");
  if (!unknownTime && !s.crossCheck) notes.push("วิธีดูความแข็งอ่อนสองวิธีให้คำตอบไม่ตรงกัน");
  return notes;
}

/** บรรทัดอธิบายของวันที่เลือกในปฏิทิน */
export function dayLines(r: Reading | null, q: Day, goal: Goal | null): string[] {
  const lines: string[] = [];
  if (r && goal) {
    const me = TH[r.dayMaster.element];
    const half = (e: Element, helps?: boolean) => `ธาตุ${TH[e]}${helps ? "หนุนดวงคุณ" : r.useful.length ? "ไม่ใช่ธาตุที่หนุนดวงคุณ" : ""}`;
    lines.push(`ราศีบน ${q.day[0]} ${half(q.stem, q.stemHelps)} · ราศีล่าง ${q.day[1]} ${half(q.branch, q.branchHelps)}`);
    if (!r.useful.length) lines.push(`ดวงคุณธาตุ${me}ค่อนข้างสมดุล ป้ายวันจึงดูจากการชงและการสมพงษ์ ส่วนคะแนนดูว่าวันนั้นเติมธาตุที่ดวงมีน้อยแค่ไหน`);
    const who = { year: `ปีเกิด (${ANIMALS[BRANCH_CHARS.indexOf(r.pillars.year[1])]})`, day: `ราศีล่างของวันเกิด (${r.pillars.day[1]})` };
    const animal = ANIMALS[BRANCH_CHARS.indexOf(q.day[1])];
    if (q.clash?.length) lines.push(`วัน${animal}ชงกับ${q.clash.map((k) => who[k]).join("และ")} ของคุณ ถ้ามีเรื่องสำคัญ เผื่อเวลาทบทวนอีกรอบ`);
    if (q.combine?.length) lines.push(`วัน${animal}สมพงษ์กับ${q.combine.map((k) => who[k]).join("และ")} ของคุณ`);
    lines.push(`เรื่องเด่นของวัน: ${ROLE[q.role!]}${r.goalElement === q.stem ? ` ตรงกับเรื่อง${GOAL_NAME[goal]}ที่คุณอยากเสริม` : ""}`);
  }
  if (q.term) lines.push(`เปลี่ยนเดือนตามปฏิทินสุริยคติจีน (${q.term.name}) เวลา ${pad2(Math.floor(q.term.minute / 60))}:${pad2(q.term.minute % 60)} น. เวลาไทย`);
  if (q.lunarDay === 1 || q.lunarDay === 15) lines.push("วันพระจีน");
  return lines;
}

// ควรทำ/ควรเลี่ยงของวัน: ตามเรื่องเด่นของวัน (role) + ป้ายวัน · ห้ามมีคำแนะนำการลงทุน/สุขภาพ
const DO = ["นัดเพื่อน คุยกับทีม ช่วยกันทำ", "นำเสนอ เล่าความคิด ทำงานสร้างสรรค์", "จัดบัญชี วางแผนใช้จ่าย ตามเรื่องเงินที่ค้าง", "เคลียร์งานค้าง ทำตามที่รับปากไว้", "อ่าน เรียนรู้ ขอคำแนะนำจากผู้รู้"] as const;
const AVOID = ["เอาตัวเองไปเทียบกับคนอื่น", "พูดเร็วโดยไม่ทันคิด", "ใช้จ่ายตามอารมณ์", "รับปากเกินกำลัง", "คิดวนจนไม่ได้ลงมือ"] as const;

export function dayAdvice(q: Day): { ok: string[]; no: string[] } {
  const k = q.role!;
  if (q.level === "careful") return { ok: ["เก็บรายละเอียด ตรวจทานงานเดิม", "เผื่อเวลาเดินทางและนัดหมาย"], no: ["เริ่มเรื่องใหม่ที่สำคัญหรือตัดสินใจแบบรีบ", "โต้เถียงให้รู้ผลในวันนี้", AVOID[k]] };
  if (q.level === "support") return { ok: ["เริ่มหรือเดินหน้าเรื่องที่ตั้งใจไว้", DO[k]], no: [AVOID[k]] };
  return { ok: [DO[k]], no: [AVOID[k]] };
}

/** พลอยของวันเสริมอะไร และปรับอะไรในดวง (ความเชื่อ ไม่รับประกันผล) */
export function gemEffect(r: Reading, goal: Goal, e: Element, level: Day["level"]): { boost: string; fix: string } {
  const d = (EL.indexOf(e) - EL.indexOf(r.dayMaster.element) + 5) % 5;
  const fix = r.useful.includes(e) ? elementAdvice(r, goal, e, true)
    : r.strength.level === "balanced" ? "ดวงคุณสมดุลอยู่แล้ว ใส่เพื่อรักษาสมดุล ไม่ได้แก้จุดอ่อนใด"
    : "เข้ากับฤดูเกิดของคุณ ช่วยปรับอุณหภูมิของดวง";
  return { boost: ROLE[d], fix: level === "careful" ? `${fix} · วันนี้เป็นวันชง ใช้เป็นเครื่องเตือนใจให้ค่อยๆ คิด` : fix };
}
