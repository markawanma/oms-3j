// lib/ring-builder/showcase/designs.ts — แบบแหวน 8 แบบ "ฝั่งโค้ด" (D1.2 · D1.3 เพิ่มเม็ดเดี่ยว · D2 P2 ย้ายค่าขายลง DB · pure · ไม่มีเรขาคณิต ไม่ import รูป/viewer)
// ฝั่งโค้ดเก็บเฉพาะ: id (whitelist) · layout · จำนวนเม็ดหลัก · คำเรียกตำแหน่ง · CZ เล็กที่มาพร้อมแหวน = ShowcaseDesignSpec
// 🔴 D2 P2: ค่าขาย (ชื่อ · ราคา · ไซซ์ · lead · เปิด/ปิด · ลำดับ · แบบเริ่มต้น) มาจาก DB ผ่าน ShowcaseCatalog (catalog.ts) — ไม่ใช่ที่นี่
//    ที่นี่เหลือชื่อ/ไซซ์/ลำดับ/แบบเริ่มต้นเดิมใน SAFE_DESIGN_DEFAULTS เพียงอย่างเดียว เพื่อโหมดปลอดภัย (DB ช้า/ล่ม) — ห้ามอ่านที่อื่นนอกจาก safeCatalog()
//    ไม่มีช่องราคา / lead days / ขนาดพลอย (มม.) — ตั้งใจ (Z3/Z7): ขนาดพลอยเป็นค่าประมาณจากรูป ห้ามถึงลูกค้า · พารามิเตอร์ 3D อยู่ viewer/row-presets.ts เชื่อมกันด้วย id เท่านั้น
// 🔴 ค่าที่ต้องมาจากเจ้าของ (ยังไม่ยืนยัน — ตั้งได้ในหลังบ้านหลัง P3 · ที่นี่คือค่าโหมดปลอดภัย):
//    (ชื่อแบบ: เจ้าของตั้งแล้ว 8 ธ.ค. 69 ธีมดนตรี — DB ปรับด้วย 0200 · ที่นี่คือค่าโหมดปลอดภัยให้ตรงกัน)
//    TODO_OWNER_SCROLL6_CENTER — ก้นหอย 6 เม็ด: ใช้กฎ 2 เม็ดกลางเหมือนฝังล็อค (TL ตั้งไว้ก่อน)
//    TODO_OWNER_EXTRA_CZ       — แบบแถวใหม่ไม่มี CZ เล็ก (มติ 9 พ.ย.: พลอยทุกเม็ดในวงขนาดเท่ากัน) · CZ เล็ก 2 เม็ดมีเฉพาะแบบไขว้
//    TODO_OWNER_SIZES          — ไซซ์แบบแถวใหม่ 50–60 (ไขว้ 55–58 ตามเดิม) · ยกเว้นเม็ดเดี่ยว: เจ้าของยืนยัน 50–60 แล้ว (1 ธ.ค. 69) · ค่าจริงตั้งใน DB (หลังบ้าน P3) — ที่นี่คือค่าโหมดปลอดภัย

/** ชื่อชั่วคราวใน 0197 seed (ก่อน 0200 เปลี่ยนชื่อ) — ใช้เทียบเพื่อแสดงป้าย "ชื่อชั่วคราว" ในหลังบ้านเท่านั้น · ห้ามใช้แสดงลูกค้า */
export const LEGACY_SEED_NAMES: Readonly<Record<string, { name: string }>> = {
  bypass2: { name: "แหวนไขว้พลอยไข่ 2 เม็ด" },
  trinity: { name: "แหวน TRINITY 3 เม็ด" },
  scroll6: { name: "แหวนก้นหอย 6 เม็ด" },
  channel4: { name: "แหวนฝังล็อค 4 เม็ด" },
  channel6: { name: "แหวนฝังล็อค 6 เม็ด" },
  bar7: { name: "แหวนเตย 7 เม็ด" },
  small7: { name: "แหวนแถวเล็ก 7 เม็ด" },
};

export const SHOWCASE_DESIGN_IDS = ["bypass2", "trinity", "scroll6", "channel4", "channel6", "bar7", "small7", "solitaire"] as const;
export type ShowcaseDesignId = (typeof SHOWCASE_DESIGN_IDS)[number];

export type ShowcaseLayout = { kind: "bypass" } | { kind: "row"; stoneCount: 1 | 3 | 4 | 6 | 7 };

/** ส่วนที่อยู่ในโค้ดเท่านั้น (ไม่มีค่าขาย) — ฟังก์ชันตำแหน่ง/จำนวนเม็ดรับแค่นี้ */
export interface ShowcaseDesignSpec {
  readonly id: ShowcaseDesignId;
  readonly layout: ShowcaseLayout;
  /** จำนวนเม็ดที่เป็น "พลอยหลัก" (1 หรือ 2) */
  readonly mainCount: 1 | 2;
  /** คำเรียกตำแหน่ง — ใช้ในป้าย "พลอยหลัก (ตำแหน่ง)" / "พลอยเสริม (ตำแหน่ง)" */
  readonly positions: { readonly main: string; readonly sub: string };
  /** จำนวน CZ เล็กที่มาพร้อมแหวน (นอกเหนือจากพลอยหลัก/เสริม) */
  readonly extraCz: number;
}

/** แบบที่ประกอบแล้ว = spec ในโค้ด + ค่าขายจาก catalog (หรือค่าโหมดปลอดภัย) — ได้จาก catalog.ts เท่านั้น */
export interface ShowcaseDesign extends ShowcaseDesignSpec {
  /** ชื่อเต็ม — ใช้ใน LINE / alt / aria */
  readonly name: string;
  /** ชื่อบน chip (สั้น · ไม่ตัดคำ) */
  readonly shortName: string;
  /** ไซซ์ที่เลือกได้ (เบอร์ร้าน · ต่อเนื่อง) */
  readonly sizes: readonly number[];
}

function rowSpec(id: ShowcaseDesignId, stoneCount: 1 | 3 | 4 | 6 | 7): ShowcaseDesignSpec {
  const two = stoneCount % 2 === 0;
  return {
    id,
    layout: { kind: "row", stoneCount },
    mainCount: two ? 2 : 1,
    positions: { main: two ? "เม็ดกลาง 2 เม็ด" : "เม็ดกลาง", sub: "เม็ดข้าง" },
    extraCz: 0,
  };
}

const SPEC_LIST: readonly ShowcaseDesignSpec[] = [
  { id: "bypass2", layout: { kind: "bypass" }, mainCount: 1, positions: { main: "เม็ดบน", sub: "เม็ดล่าง" }, extraCz: 2 },
  rowSpec("trinity", 3),
  rowSpec("scroll6", 6), // TODO_OWNER_SCROLL6_CENTER
  rowSpec("channel4", 4),
  rowSpec("channel6", 6),
  rowSpec("bar7", 7),
  rowSpec("small7", 7),
  rowSpec("solitaire", 1),
];

/** จำนวนเม็ดที่ลูกค้าเลือกสีได้ (D1.2a): ไขว้ = 2 (บน/ล่าง) · แถว = จำนวนเม็ดของแบบ · ใช้เป็นคีย์จำสีต่อจำนวนเม็ด */
export function ownSlotCount(d: ShowcaseDesignSpec): number {
  return d.layout.kind === "row" ? d.layout.stoneCount : 2;
}

/**
 * โหมดปลอดภัยเท่านั้น (DB ช้า/ล่ม — catalog.ts safeCatalog): ชื่อ/ไซซ์/ลำดับ/แบบเริ่มต้น "ตามที่ขึ้นหน้าอยู่ก่อน D2" · ไม่มีราคา/lead (ห้ามมี fallback ราคา — หลังเจ้าของแก้ราคา ค่าในโค้ดคือราคาผิด)
 * ลำดับ (เจ้าของสั่ง 24 พ.ย. 69): จำนวนเม็ดน้อย→มาก · เท่ากันคงลำดับใน SPEC_LIST (Array.sort เสถียร ES2019) — นับตามที่ลูกค้าเห็นในชื่อ (ไขว้ = 2) ไม่ใช่ gemSlotCount ที่นับ CZ เล็กของไขว้เป็น 4
 * แบบเริ่มต้น (มติเจ้าของ 1 ธ.ค. 69): เม็ดเดี่ยว
 */
export const SAFE_DESIGN_DEFAULTS: Readonly<Record<ShowcaseDesignId, { name: string; shortName: string; sizeMin: number; sizeMax: number }>> = {
  bypass2: { name: "Duet · แหวนไขว้ 2 เม็ด", shortName: "Duet · ไขว้ 2 เม็ด", sizeMin: 55, sizeMax: 58 },
  trinity: { name: "Chord · แหวนเรียง 3 เม็ด", shortName: "Chord · 3 เม็ด", sizeMin: 50, sizeMax: 60 },
  scroll6: { name: "Lyric · แหวนลายก้นหอย 6 เม็ด", shortName: "Lyric · ก้นหอย 6", sizeMin: 50, sizeMax: 60 },
  channel4: { name: "Beat · แหวนฝังราง 4 เม็ด", shortName: "Beat · ราง 4 เม็ด", sizeMin: 50, sizeMax: 60 },
  channel6: { name: "Tempo · แหวนฝังราง 6 เม็ด", shortName: "Tempo · ราง 6 เม็ด", sizeMin: 50, sizeMax: 60 },
  bar7: { name: "Scale · แหวนจับเตย 7 เม็ด", shortName: "Scale · เตย 7 เม็ด", sizeMin: 50, sizeMax: 60 },
  small7: { name: "Trill · แหวนแถวเล็ก 7 เม็ด", shortName: "Trill · เล็ก 7 เม็ด", sizeMin: 50, sizeMax: 60 },
  solitaire: { name: "Solo · แหวนเม็ดเดี่ยว (1 เม็ด)", shortName: "Solo · 1 เม็ด", sizeMin: 50, sizeMax: 60 },
};
export const SAFE_DEFAULT_ID: ShowcaseDesignId = "solitaire";
export const SAFE_DESIGN_ORDER: readonly ShowcaseDesignId[] = [...SPEC_LIST].sort((a, b) => ownSlotCount(a) - ownSlotCount(b)).map((d) => d.id);

/** id ต้องอยู่ใน whitelist (เทียบค่าตรงๆ ไม่เดินโซ่ prototype) */
export function isShowcaseDesignId(raw: unknown): raw is ShowcaseDesignId {
  return typeof raw === "string" && (SHOWCASE_DESIGN_IDS as readonly string[]).includes(raw);
}

/** spec ฝั่งโค้ดจาก id — id ผิด = undefined (ไม่ throw) · ไม่มีชื่อ/ไซซ์/ราคา: ต้องการค่าพวกนั้นให้ใช้ findCatalogDesign (catalog.ts) */
export function findShowcaseSpec(id: unknown): ShowcaseDesignSpec | undefined {
  return isShowcaseDesignId(id) ? SPEC_LIST.find((d) => d.id === id) : undefined;
}

/** spec จาก id ที่ผ่านด่านแล้ว (type guard ผ่าน ShowcaseDesignId) */
export function getShowcaseSpec(id: ShowcaseDesignId): ShowcaseDesignSpec {
  const d = SPEC_LIST.find((x) => x.id === id);
  if (!d) throw new Error(`designs: ไม่มีแบบ "${String(id)}"`);
  return d;
}

/** เม็ดเดี่ยว (แถว 1 เม็ด) — ไม่มี "พลอยหลัก/เสริม/ทุกเม็ด/เม็ด n/ซ้ายไปขวา" ในข้อความลูกค้า (Z13) · ทุกจุดที่เขียนคำพวกนี้ต้อง branch ด้วยฟังก์ชันนี้ */
export function isSingleStone(d: ShowcaseDesignSpec): boolean {
  return d.layout.kind === "row" && d.layout.stoneCount === 1;
}

/** จำนวนเม็ดของวง (ไขว้ = พลอยไข่ 2 เม็ด + CZ เล็ก = 4 เม็ดในโมเดล แต่นับพลอยหลัก/เสริม 2 เม็ด) */
export function gemSlotCount(d: ShowcaseDesignSpec): number {
  return d.layout.kind === "row" ? d.layout.stoneCount : 4;
}

/** ดัชนีเม็ด "พลอยหลัก" ของแถว n เม็ด (เรียงซ้าย→ขวา): คี่ = 1 เม็ดกลาง · คู่ = 2 เม็ดกลาง · ค่าแปลก = [] */
export function mainIndexes(n: number): number[] {
  if (!Number.isInteger(n) || n < 1) return [];
  return n % 2 === 1 ? [(n - 1) / 2] : [n / 2 - 1, n / 2];
}

/** ชุดรายเม็ดจากคู่ (หลัก, เสริม): เม็ดกลาง (mainIndexes) = หลัก ที่เหลือ = เสริม — ตรงกับที่โหมดแบบแนะนำแสดง */
export function seedFromPair<T>(n: number, main: T, secondary: T): T[] {
  const mains = new Set(mainIndexes(n));
  return Array.from({ length: n }, (_, i) => (mains.has(i) ? main : secondary));
}

/** ป้ายบทบาท: "พลอยหลัก (เม็ดกลาง)" / "พลอยเสริม (เม็ดข้าง)" — ข้อความมาจากแบบเท่านั้น (ห้ามพิมพ์ "บน/ล่าง" ตายตัวในคอมโพเนนต์) */
export function roleMainLabel(d: ShowcaseDesignSpec): string {
  return `พลอยหลัก (${d.positions.main})`;
}
export function roleSubLabel(d: ShowcaseDesignSpec): string {
  return `พลอยเสริม (${d.positions.sub})`;
}

/** บรรทัดอธิบายตำแหน่ง (หัวแผงพลอย) — ท้ายประโยคเรื่อง CZ เล็กแสดงเฉพาะแบบที่มี extraCz */
export function placementNote(d: ShowcaseDesignSpec): string | null {
  if (isSingleStone(d)) return null; // เม็ดเดียว: ไม่มีหลัก/เสริมให้อธิบาย (D1.3 §15.3 จุดที่ 1)
  const base =
    d.layout.kind === "bypass"
      ? `${d.positions.main} = พลอยหลัก · ${d.positions.sub} = พลอยเสริม`
      : `${d.positions.main} = พลอยหลัก · ${d.positions.sub}ที่เหลือ = พลอยเสริม`;
  return d.extraCz > 0 ? `${base} · CZ เล็ก ${d.extraCz} เม็ดมาพร้อมแหวน` : base;
}
