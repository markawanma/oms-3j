// lib/tools-hub/config.ts — ข้อมูล + copy ของหน้ารวมเครื่องมือลูกค้า (hub) จุดเดียว (ux-tools-hub.md §2 §9)
// pure: ไม่อ่าน env · ไม่ import "use server" (หน้าอยู่ใต้ (quiz) ซึ่ง exempt จาก auth gate)
//
// ค่าที่เจ้าของเคาะแล้ว (18 พ.ย. 69 — บันทึกใน ux-tools-hub.md ข้อ 12): ลำดับการ์ด วัดไซซ์ → แบบทดสอบพลอย → ดูแหวน · การ์ดทั้ง 3 ใบสไตล์เดียวกัน (outline) · หัวข้อ "เครื่องมือเลือกแหวนของ 3J" · ไม่มีคำสัญญาเชิงบริการใต้หัวข้อ
// ค่าติดต่อ: ใช้ LINE_OA_URL เดิมเท่านั้น (เจ้าของยืนยัน 24 ต.ค. 69) · ไม่ใส่เบอร์/อีเมล/social อื่น
import { GEM_QUIZ_PATH, RING_SIZE_PATH, SHOWCASE_PATH } from "@/lib/ring-builder/showcase/config";

export type HubToolId = "ring-builder" | "gem-quiz" | "ring-size" | "gem-balance" | "oem-estimate";

export interface HubTool {
  id: HubToolId;
  /** <a href> ธรรมดา relative — ห้าม next/link (header XFO/CSP/Permissions-Policy ติดเฉพาะตอนโหลดหน้าเต็ม · design L2/R3) */
  href: string;
  title: string;
  description: string;
  /** hub ไม่แสดงราคา/จำนวนวัน (ราคา+lead ตั้งต่อแบบใน DB — D2) · ห้ามพิมพ์เลขราคา/วันของแหวนที่นี่ */
  meta: string;
  cta: string;
}

/** array นี้คือลำดับที่แสดง · การ์ดทั้งหมดสไตล์เดียวกัน ไม่มีการ์ดเด่น (มติเจ้าของ 18 พ.ย. 69) */
export const HUB_TOOLS: readonly HubTool[] = [
  {
    id: "ring-size",
    href: RING_SIZE_PATH,
    title: "วัดไซซ์แหวน",
    description: "วัดนิ้วด้วยหน้าจอมือถือ ไม่ต้องไปร้าน ไม่ต้องมีอุปกรณ์พิเศษ",
    meta: "ไม่กี่นาที · ใช้เหรียญ 10 บาทหรือบัตร 1 ใบ",
    cta: "วัดไซซ์",
  },
  {
    id: "gem-quiz",
    href: GEM_QUIZ_PATH,
    title: "แบบทดสอบพลอยประจำวัน",
    description: "ตอบ 5 คำถามสั้นๆ เพื่อดูพลอยที่เข้ากับวันของคุณ",
    meta: "ไม่ถึง 1 นาที · ได้พลอยแนะนำ 3 แบบ",
    cta: "ทำแบบทดสอบ",
  },
  {
    id: "ring-builder",
    href: SHOWCASE_PATH,
    title: "ดูแหวนและลองพลอย",
    // D2 P2 (design §4.5): hub ไม่อ่าน DB → ไม่มีจำนวนแบบ/จำนวนวัน (เจ้าของเปิด/ปิดแบบและตั้ง lead ต่อแบบได้ ค่าในโค้ดจะไม่ตรง) · meta = ถ้อยคำกลางที่ไม่ผูกตัวเลข รอ Padmé ยืนยัน
    description: "เลือกแบบแหวน ลองสลับพลอยบนแหวน เลือกไซซ์ แล้วส่งให้แอดมินยืนยัน",
    meta: "พรีออเดอร์ · ดูภาพจำลองก่อนสั่ง",
    cta: "ดูแหวน",
  },
  // ต่อท้ายเพื่อคงลำดับ 3 ใบที่เจ้าของเคาะ · เจ้าของยืนยันชื่อ/ข้อความการ์ดนี้ 23 ธ.ค. 69 + ให้ระบุว่าเป็นการดูแบบปาจื้อ
  {
    id: "gem-balance",
    href: "/gem-balance",
    title: "ปาจื้อ BaZi: พลอยที่เข้ากับธาตุของคุณ",
    description: "อ่านดวงสี่เสาตามหลักปาจื้อ ดูธาตุประจำตัว แล้วบอกว่าพลอยไหนเหมาะและไม่เหมาะ พร้อมเหตุผล เป็นความเชื่อส่วนบุคคล",
    meta: "ใช้เพศ วันเกิด เวลาเกิด และจังหวัด ไม่รู้เวลาเกิดก็ทำได้",
    cta: "เริ่มแบบเต็ม",
  },
  // มติเจ้าของ 24 ธ.ค. 69: เพิ่มการ์ดรับผลิตตามแบบ (ต่อท้าย คงลำดับเดิม) · ไม่มีตัวเลขราคา
  {
    id: "oem-estimate",
    href: "/oem-estimate",
    title: "รับผลิตตามแบบ",
    description: "ส่งแบบให้ทีมดูและประเมินราคาเบื้องต้น เครื่องประดับเงิน 925 และทองเหลือง",
    meta: "แนบรูปแบบได้ · ทีมติดต่อกลับ",
    cta: "ประเมินราคา",
  },
];

export const TOOLS_HUB_COPY = {
  pageTitle: "เครื่องมือเลือกแหวน | 3J Jewelry",
  pageDescription: "เครื่องมือเลือกแหวนของ 3J Jewelry — ดูแหวน ทำแบบทดสอบพลอย วัดไซซ์แหวนด้วยมือถือ",
  heading: "เครื่องมือเลือกแหวนของ 3J",
  subheading: "เริ่มจากสิ่งที่อยากทำตอนนี้",
  toolsLabel: "เครื่องมือ",
  lastMeasured: (n: number) => `ผลวัดล่าสุด: เบอร์ ${n}`,
  contactHeading: "ไม่แน่ใจจะเริ่มตรงไหน? ทักแอดมินได้",
  contactCta: "ทักแอดมินทาง LINE",
  footnote: "ภาพแหวนในเครื่องมือเป็นภาพจำลอง ยังไม่ใช่การสั่งซื้อ",
} as const;
