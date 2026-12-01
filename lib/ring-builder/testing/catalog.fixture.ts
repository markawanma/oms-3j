// lib/ring-builder/testing/catalog.fixture.ts — ข้อมูลทดสอบ "เฉพาะเทสต์" · ห้าม import จากโค้ดที่ขึ้น production (lib/ring-builder/showcase/catalog.test.ts ตรวจ) · อยู่นอก showcase/ เพื่อไม่ให้ copy-guard ของโค้ดลูกค้า (config.test) ต้องผ่อน
// SEED_RAW = ผล rb_showcase_public ตามค่า seed ของ migration 0197 เป๊ะ (790/890 · ไซซ์ · lead 21 · ลำดับ · default เม็ดเดี่ยว) — ตัวเลข 790/890 ล็อกที่ verify-0197 + ไฟล์นี้ที่เดียว
// เทสต์เดิมที่เคยอ่านค่าคงที่จากโค้ด (config.ts/designs.ts) ใช้ SEED_CATALOG แทน = ผลลัพธ์ต้องเท่าเดิมทุกตัวอักษร (golden: __golden__/before-d2.json)
import { catalogDesigns, mapShowcaseCatalog, type ShowcaseCatalog } from "../showcase/catalog";
import { emptyShowcaseParams } from "../showcase/quiz-link";

const row = (key: string, name: string, short_name: string, price_thb: number, size_min: number, size_max: number) => ({ key, name, short_name, price_thb, size_min, size_max, lead_days: 21 });

export const SEED_RAW = {
  as_of: "2026-12-01T03:00:00.000000Z",
  config_version: 1,
  default_key: "solitaire",
  designs: [
    row("solitaire", "เม็ดเดี่ยว (1 เม็ด)", "เม็ดเดี่ยว (1 เม็ด)", 790, 50, 60),
    row("bypass2", "แหวนไขว้พลอยไข่ 2 เม็ด", "ไขว้ 2 เม็ด", 890, 55, 58),
    row("trinity", "แหวน TRINITY 3 เม็ด", "TRINITY 3 เม็ด", 890, 50, 60),
    row("channel4", "แหวนฝังล็อค 4 เม็ด", "ฝังล็อค 4 เม็ด", 890, 50, 60),
    row("scroll6", "แหวนก้นหอย 6 เม็ด", "ก้นหอย 6 เม็ด", 890, 50, 60),
    row("channel6", "แหวนฝังล็อค 6 เม็ด", "ฝังล็อค 6 เม็ด", 890, 50, 60),
    row("bar7", "แหวนเตย 7 เม็ด", "เตย 7 เม็ด", 890, 50, 60),
    row("small7", "แหวนแถวเล็ก 7 เม็ด", "แถวเล็ก 7 เม็ด", 890, 50, 60),
  ],
};

const seed = mapShowcaseCatalog(SEED_RAW);
if (!seed) throw new Error("catalog.fixture: SEED_RAW ไม่ผ่าน mapper");
export const SEED_CATALOG: ShowcaseCatalog = seed;

/** แบบที่ประกอบแล้ว (ลำดับเท่ากับที่ลูกค้าเห็น) — แทน DESIGNS เดิมในเทสต์ */
export const SEED_DESIGNS = catalogDesigns(SEED_CATALOG);

/** params เข้าตรงของ SEED_CATALOG (แทน EMPTY_SHOWCASE_PARAMS เดิม) */
export const EMPTY_SHOWCASE_PARAMS = emptyShowcaseParams(SEED_CATALOG);

/** catalog live ที่แก้บางแบบจาก SEED (ไม่แก้ SEED) — ตัวช่วยเทสต์ */
export function liveCatalog(edit: (rows: ReturnType<typeof row>[]) => ReturnType<typeof row>[], defaultKey = "solitaire"): ShowcaseCatalog {
  const c = mapShowcaseCatalog({ ...SEED_RAW, default_key: defaultKey, designs: edit(SEED_RAW.designs.map((d) => ({ ...d }))) });
  if (!c) throw new Error("catalog.fixture: liveCatalog ไม่ผ่าน mapper");
  return c;
}
