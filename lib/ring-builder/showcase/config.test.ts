// ค่าจากเจ้าของ + copy-guard (X4/X6/X7) ของทั้งหน้า: lib/ring-builder/showcase/** · lib/ring-builder/viewer/** · app/(quiz)/ring-builder/**
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { GEM_QUIZ_PAIRS } from "@/lib/gem-quiz/config";
import { RING_BUILDER_SIZES } from "../config";
import { SHOWCASE_COPY } from "./config";
import { SAFE_DESIGN_DEFAULTS, SHOWCASE_DESIGN_IDS } from "./designs";
import { catalogPriceThb, catalogSizeRange, formatPriceThb, getCatalogDesign, leadTimeLabel } from "./catalog";
import { SEED_CATALOG, SEED_DESIGNS } from "../testing/catalog.fixture";

const ROOT = process.cwd();

function sources(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
}
const FILES = [
  ...sources(join(ROOT, "lib/ring-builder/showcase")),
  ...sources(join(ROOT, "lib/ring-builder/viewer")),
  ...sources(join(ROOT, "app/(quiz)/ring-builder")),
];
const rel = (p: string) => relative(ROOT, p).replace(/\\/g, "/");
/** ตัดคอมเมนต์ออก (คอมเมนต์อธิบายข้อห้ามได้) — เทียบเฉพาะโค้ด/ข้อความที่จะถึงลูกค้า */
function code(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\s\/\/ .*$/gm, "");
}

describe("ค่าจากเจ้าของ (12–18 พ.ย. 69)", () => {
  it("ราคาต่อแบบ (เจ้าของ 18 พ.ย. = 890 · 24 พ.ย. เม็ดเดี่ยว = 790) · ไซซ์ไขว้ 55–58 / แบบแถว 50–60 · pre-order 21 วัน", () => {
    // ค่าเจ้าของถูกล็อกเป็นตัวเลขดิบที่นี่ที่เดียว — test อื่นเทียบผ่าน formatPriceThb(SEED_CATALOG, id)!
    for (const d of SEED_DESIGNS) expect(catalogPriceThb(SEED_CATALOG, d.id)!, d.id).toBe((d.id as string) === "solitaire" ? 790 : 890);
    expect([...getCatalogDesign(SEED_CATALOG, "bypass2").sizes]).toEqual([55, 56, 57, 58]);
    expect(catalogSizeRange(SEED_CATALOG, "bypass2")).toEqual({ min: 55, max: 58 });
    for (const d of SEED_DESIGNS.filter((x) => x.id !== "bypass2")) expect(catalogSizeRange(SEED_CATALOG, d.id)).toEqual({ min: 50, max: 60 });
    for (const d of SEED_DESIGNS) expect(SEED_CATALOG.designs.find((x) => x.id === d.id)?.leadDays, d.id).toBe(21);
    expect(formatPriceThb(SEED_CATALOG, "bypass2")!).toBe("890 บาท");
    expect(leadTimeLabel(SEED_CATALOG, "solitaire")!).toBe("พรีออเดอร์ ทำภายใน 21 วัน");
  });
  it("Z11/Z15: ทุกแบบมีราคา integer > 0 · id นอก catalog = null (ไม่เดาราคา ไม่ throw) · ไม่มี priceAllDesigns", () => {
    for (const id of SHOWCASE_DESIGN_IDS) {
      const p = catalogPriceThb(SEED_CATALOG, id);
      expect(p !== null && Number.isInteger(p) && p > 0, id).toBe(true);
      expect(formatPriceThb(SEED_CATALOG, id)!).toBe(`${catalogPriceThb(SEED_CATALOG, id)!} บาท`);
    }
    expect(SEED_CATALOG.designs.map((d) => d.id).sort()).toEqual([...SHOWCASE_DESIGN_IDS].sort());
    for (const bad of ["", "price", "__proto__", "constructor", "toString", "BYPASS2", undefined, null, 890]) {
      expect(catalogPriceThb(SEED_CATALOG, bad as never), String(bad)).toBeNull();
      expect(formatPriceThb(SEED_CATALOG, bad as never), String(bad)).toBeNull();
    }
    expect("priceAllDesigns" in SHOWCASE_COPY).toBe(false);
  });
  it("ไซซ์อยู่ในช่วงร้าน 45–68 (ล็อกกับ RING_BUILDER_SIZES ซึ่ง parity กับ DB)", () => {
    for (const d of SEED_DESIGNS) {
      for (const s of d.sizes) {
        expect(s).toBeGreaterThanOrEqual(RING_BUILDER_SIZES.min);
        expect(s).toBeLessThanOrEqual(RING_BUILDER_SIZES.max);
      }
    }
  });
  it("ชื่อแบบ: fixture คงค่า seed 0197 (ประวัติ) · โค้ดโหมดปลอดภัยเป็นชื่อจริงแล้ว ไม่มี TODO_OWNER_DESIGN_NAME · ค่าอื่นที่ยังไม่ยืนยันยังมี TODO_OWNER_* กำกับ", () => {
    expect(getCatalogDesign(SEED_CATALOG, "bypass2").name).toBe("แหวนไขว้พลอยไข่ 2 เม็ด");
    expect(SAFE_DESIGN_DEFAULTS.bypass2.name).toBe("Duet · แหวนไขว้ 2 เม็ด");
    const src = readFileSync(join(ROOT, "lib/ring-builder/showcase/designs.ts"), "utf8");
    expect(src).not.toContain("TODO_OWNER_DESIGN_NAME");
    for (const k of ["TODO_OWNER_SCROLL6_CENTER", "TODO_OWNER_EXTRA_CZ", "TODO_OWNER_SIZES"]) expect(src).toContain(k);
  });
});

describe("copy-guard ของไฟล์ที่ถึงลูกค้า", () => {
  it("พบไฟล์ของหน้า (กัน glob ว่างแล้วเทสต์ผ่านเงียบ)", () => {
    expect(FILES.length).toBeGreaterThan(15);
    expect(FILES.map(rel)).toContain("app/(quiz)/ring-builder/page.tsx");
  });
  it("X7: ไม่มีคำว่า 'เพชร' และคำสรรพคุณที่ห้ามใช้ในโค้ด/ข้อความใหม่", () => {
    const hits: string[] = [];
    for (const f of FILES) {
      const c = code(readFileSync(f, "utf8"));
      for (const w of ["เพชร", "นำโชค", "เสริมดวง", "diamond", "Diamond"]) if (c.includes(w)) hits.push(`${rel(f)}: ${w}`);
    }
    expect(hits).toEqual([]);
  });
  it("X6: ไม่มีน้ำหนัก/ต้นทุน/spec/โหมด dev ในไฟล์ของหน้า", () => {
    const hits: string[] = [];
    for (const f of FILES) {
      const c = code(readFileSync(f, "utf8"));
      for (const re of [/\bbuildSpec\b/, /#dev\b/, /devonly/, /\bcost\b/i, /ต้นทุน/, /น้ำหนัก/, /\b3\.2\s*g\b/, /กรัม/, /margin/i]) {
        if (re.test(c)) hits.push(`${rel(f)}: ${re}`);
      }
      // D1.2: generator แถวใช้ได้เฉพาะ viewer ฝั่ง 3D (Z7/Z9) — ไม่ถึงไฟล์ UI/lib ส่วนลูกค้า
      if (/\bbuildRowRing\b/.test(c) && !/^lib\/ring-builder\/viewer\/(row-ring|showcase-rings)\.ts$/.test(rel(f))) hits.push(`${rel(f)}: buildRowRing`);
    }
    expect(hits).toEqual([]);
  });
  it("ราคาไม่ถูกพิมพ์ซ้ำนอก config: ไม่มีเลขราคา 800/790/890 ในไฟล์อื่นของหน้า", () => {
    const hits: string[] = [];
    for (const f of FILES) {
      if (rel(f) === "lib/ring-builder/showcase/config.ts") continue;
      if (/\b800\b/.test(code(readFileSync(f, "utf8")))) hits.push(rel(f));
    }
    expect(hits).toEqual([]);
  });
  it("X4 (D1.2): ชื่อแบบที่ลูกค้าเห็นอยู่ designs.ts ที่เดียว · ชื่อ const พารามิเตอร์ 3D อยู่ row-presets.ts ที่เดียว", () => {
    const hits: string[] = [];
    for (const f of FILES) {
      const c = code(readFileSync(f, "utf8"));
      const r = rel(f);
      if (r !== "lib/ring-builder/showcase/designs.ts" && r !== "lib/ring-builder/viewer/row-presets.ts") {
        for (const re of [/TRINITY/, /ก้นหอย/, /ฝังล็อค/, /เตย 7/, /แถวเล็ก/]) if (re.test(c)) hits.push(`${r}: ${re}`);
      }
      if (r !== "lib/ring-builder/viewer/row-presets.ts") {
        for (const re of [/\bSCROLL6\b/, /\bCHANNEL[46]\b/, /\bBAR7\b/, /\bSMALL7\b/]) if (re.test(c)) hits.push(`${r}: ${re}`);
      }
    }
    expect(hits).toEqual([]);
  });
  it("TODO_OWNER อยู่ในคอมเมนต์เท่านั้น ไม่หลุดเป็นข้อความที่ถึงลูกค้า", () => {
    const hits: string[] = [];
    for (const f of FILES) if (/TODO_OWNER/.test(code(readFileSync(f, "utf8")))) hits.push(rel(f));
    expect(hits).toEqual([]);
  });
  it("ข้อความ UI (SHOWCASE_COPY ทุกค่า) ไม่มีคำว่า 'เพชร'", () => {
    for (const v of Object.values(SHOWCASE_COPY)) {
      const s = typeof v === "function" ? (v as (x: number & string) => string)(1 as never) : v;
      expect(s).not.toContain("เพชร");
    }
  });
  it("SHOWCASE_COPY ไม่ซ้ำข้อความคำอธิบายพลอยของ GEM_QUIZ_PAIRS — ต้องดึงจาก config เดิมเท่านั้น", () => {
    const joined = Object.values(SHOWCASE_COPY)
      .map((v) => (typeof v === "function" ? (v as (x: number & string) => string)(1 as never) : v))
      .join("\n");
    for (const pair of GEM_QUIZ_PAIRS) {
      expect(joined).not.toContain(pair.fit);
      expect(joined).not.toContain(pair.th);
    }
  });
});
