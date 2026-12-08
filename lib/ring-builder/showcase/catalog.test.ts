// D2 P2 — catalog.ts (mapper fail closed · safe mode) + "ผลลัพธ์เท่าเดิมทุกตัวอักษร" เทียบ golden ที่เก็บจากโค้ดก่อนย้ายแหล่งค่า (before-d2.json)
// ครอบ: H10 (แบบที่ปิดไม่เข้า catalog) · H16 (safe ไม่มีตัวเลขบาท/วัน) · H17 (ราคาแหล่งเดียว) · H19 (key นอก whitelist) · N1 (ลิงก์เดิมเปิดแบบเดิม) · N2 (790/890 ไซซ์ ลำดับ default ชื่อเท่าเดิม)
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { catalogDesigns, catalogLeadDays, catalogPriceThb, findCatalogDesign, formatPriceThb, getCatalogDesign, isCatalogDesignId, leadTimeLabel, mapShowcaseCatalog, safeCatalog } from "./catalog";
import { SEED_CATALOG, SEED_DESIGNS, SEED_RAW, liveCatalog } from "../testing/catalog.fixture";
import { SHOWCASE_COPY } from "./config";
import { SAFE_DESIGN_DEFAULTS, SHOWCASE_DESIGN_IDS } from "./designs";
import { buildShowcaseDetailRows } from "./detail-rows";
import { buildShowcaseLineHref, buildShowcaseLineMessage, isShowcaseSize, type ShowcaseChoice } from "./line-message";
import { emptyShowcaseParams, readShowcaseParams } from "./quiz-link";

const ROOT = process.cwd();
const golden = JSON.parse(readFileSync(join(ROOT, "lib/ring-builder/showcase/__golden__/before-d2.json"), "utf8")) as {
  order: string[];
  defaultId: string;
  designs: { id: string; name: string; shortName: string; sizes: number[]; price: string; lead: string }[];
  cases: Record<string, { msg: string | null; rows: unknown }>;
  rParam: Record<string, string>;
};
const PRICE_RE = /\d[\d,]*\s*บาท/;
const DAYS_RE = /ภายใน\s*\d+\s*วัน|\d+\s*วัน/;

describe("N2 — ค่าจาก catalog (seed) เท่ากับที่ขึ้นหน้าก่อน D2 ทุกตัวอักษร", () => {
  it("ลำดับ · default · ชื่อ · ชื่อสั้น · ไซซ์ · ราคา · lead เท่า golden", () => {
    expect(SEED_DESIGNS.map((d) => d.id)).toEqual(golden.order);
    expect(SEED_CATALOG.defaultId).toBe(golden.defaultId);
    expect(golden.designs).toHaveLength(8);
    for (const g of golden.designs) {
      const d = getCatalogDesign(SEED_CATALOG, g.id as never);
      expect({ name: d.name, shortName: d.shortName, sizes: [...d.sizes] }, g.id).toEqual({ name: g.name, shortName: g.shortName, sizes: g.sizes });
      expect(formatPriceThb(SEED_CATALOG, g.id), g.id).toBe(g.price);
      expect(leadTimeLabel(SEED_CATALOG, g.id), g.id).toBe(g.lead);
    }
  });
  it("ตัวเลขที่เจ้าของยืนยัน: เม็ดเดี่ยว 790 · อีก 7 แบบ 890 · lead 21 วัน · ไซซ์ไขว้ 55–58 / อื่น 50–60", () => {
    for (const d of SEED_DESIGNS) {
      expect(catalogPriceThb(SEED_CATALOG, d.id), d.id).toBe(d.id === "solitaire" ? 790 : 890);
      expect(catalogLeadDays(SEED_CATALOG, d.id), d.id).toBe(21);
    }
    expect(getCatalogDesign(SEED_CATALOG, "bypass2").sizes).toEqual([55, 56, 57, 58]);
  });
  it("ข้อความ LINE + แถวสรุป ทุกแบบ × พลอย × ไซซ์ (120 เคส) เท่า golden เป๊ะ", () => {
    let n = 0;
    for (const [k, g] of Object.entries(golden.cases)) {
      const [id, ch, sz] = k.split("|");
      const d = getCatalogDesign(SEED_CATALOG, id as never);
      const cycle = ["garnet", "cz", "amethyst", "citrine", "peridot", "blue_topaz", "cz"] as const;
      const nSlots = d.layout.kind === "row" ? d.layout.stoneCount : 2;
      const choices: Record<string, ShowcaseChoice> = {
        direct: { kind: "direct" },
        unpicked: { kind: "direct", unpicked: true },
        rec1: { kind: "rec", index: 1, top: "garnet", bottom: "amethyst" },
        rec3: { kind: "rec", index: 3, top: "citrine", bottom: "blue_topaz" },
        own: d.layout.kind === "row" ? { kind: "ownSlots", codes: cycle.slice(0, nSlots) } : { kind: "own", top: "garnet", bottom: "cz" },
      };
      const input = { designId: d.id, choice: choices[ch], size: sz === "null" ? null : Number(sz) };
      expect(buildShowcaseLineMessage(input, SEED_CATALOG), k).toBe(g.msg);
      const got = buildShowcaseDetailRows(input, SEED_CATALOG)!;
      // golden เป็นของก่อนมี kind — เทียบ label/value/editTarget เท่าเดิม แล้วตรวจ kind แยก (มีแถว price แถวเดียวและเป็นแถวสุดท้าย)
      expect(got.map(({ label, value, editTarget }) => ({ label, value, editTarget })), k).toEqual(g.rows);
      expect(got.filter((r) => r.kind === "price").map((r) => r.label), k).toEqual([SHOWCASE_COPY.summaryPrice]);
      expect(got[got.length - 1].kind, k).toBe("price");
      n++;
    }
    expect(n).toBe(120);
  });
  it("N1: ลิงก์เดิม — r ทุก key เปิดแบบนั้น · ไม่มี r / ผิดรูป = เม็ดเดี่ยว (เท่า golden)", () => {
    for (const [r, ring] of Object.entries(golden.rParam)) {
      const sp = r === "undefined" ? {} : { r };
      expect(readShowcaseParams(sp, SEED_CATALOG).ring, r).toBe(ring);
    }
  });
});

describe("mapShowcaseCatalog — fail closed ทีละแถว", () => {
  const good = SEED_RAW.designs[1]; // bypass2
  const withRows = (rows: unknown[], extra: Record<string, unknown> = {}) => mapShowcaseCatalog({ ...SEED_RAW, designs: rows, ...extra });

  it("seed ผ่านครบ 8 แบบ ตามลำดับ DB · key ของแต่ละแบบ = allowlist (ไม่มี field ดิบหลุด)", () => {
    expect(SEED_CATALOG.mode).toBe("live");
    expect(SEED_CATALOG.designs).toHaveLength(8);
    expect(Object.keys(SEED_CATALOG).sort()).toEqual(["asOf", "defaultId", "designs", "mode"]);
    for (const d of SEED_CATALOG.designs) expect(Object.keys(d).sort()).toEqual(["id", "leadDays", "name", "priceThb", "shortName", "sizeMax", "sizeMin"]);
    const leaky = mapShowcaseCatalog({ ...SEED_RAW, secret: "x", designs: [{ ...good, is_enabled: false, sort: 5, updated_by: "uuid", cost: 9, price_history: [1] }] });
    expect(JSON.stringify(leaky)).not.toMatch(/is_enabled|updated_by|cost|price_history|secret|sort/);
  });
  it("ราคาผิด (0 · ติดลบ · 99 · 100001 · ทศนิยม · สตริง · NaN · Infinity · null) = ทิ้งแถว", () => {
    for (const price of [0, -890, 99, 100001, 890.5, "890", "NaN", Number.NaN, Infinity, null, undefined, 1e9]) {
      const c = withRows([good, { ...SEED_RAW.designs[2], price_thb: price }]);
      expect(c?.designs.map((d) => d.id), String(price)).toEqual(["bypass2"]);
    }
    expect(withRows([{ ...good, price_thb: 100 }])?.designs[0].priceThb).toBe(100);
    expect(withRows([{ ...good, price_thb: 100000 }])?.designs[0].priceThb).toBe(100000);
  });
  it("ไซซ์ผิด (นอก 45–68 · min>max · ทศนิยม · สตริง) · lead ผิด (0 · 121 · สตริง) · ชื่อผิด (ว่าง · ยาวเกิน · ไม่ใช่ string · control) = ทิ้งแถว", () => {
    const bad: Record<string, unknown>[] = [
      { size_min: 44 }, { size_max: 69 }, { size_min: 60, size_max: 50 }, { size_min: 50.5 }, { size_min: "50" },
      { lead_days: 0 }, { lead_days: 121 }, { lead_days: "21" }, { lead_days: 21.5 },
      { name: "" }, { name: "   " }, { name: "ก".repeat(41) }, { name: 5 }, { name: "a\u0000b" }, { short_name: "ก".repeat(21) }, { short_name: null },
    ];
    for (const patch of bad) {
      expect(withRows([good, { ...SEED_RAW.designs[2], ...patch }])?.designs.map((d) => d.id), JSON.stringify(patch)).toEqual(["bypass2"]);
    }
    expect(withRows([{ ...good, name: "ก".repeat(40), short_name: "ข".repeat(20) }])?.designs).toHaveLength(1);
  });
  it("H19: key นอก whitelist / prototype / ผิดรูป ถูกทิ้ง · key ซ้ำเก็บตัวแรก", () => {
    for (const key of ["ninja", "__proto__", "constructor", "BYPASS2", "", null, 5]) {
      expect(withRows([good, { ...SEED_RAW.designs[2], key }])?.designs.map((d) => d.id), String(key)).toEqual(["bypass2"]);
    }
    const dup = withRows([good, { ...good, price_thb: 999 }]);
    expect(dup?.designs).toHaveLength(1);
    expect(dup?.designs[0].priceThb).toBe(890);
  });
  it("โครงบนสุดผิด / ไม่เหลือแบบเลย = null (ผู้เรียก throw → ไม่ cache safe)", () => {
    for (const v of [null, undefined, "x", 5, [], {}, { ...SEED_RAW, designs: {} }, { ...SEED_RAW, designs: "x" }, { ...SEED_RAW, as_of: 5 }, { ...SEED_RAW, as_of: undefined }]) {
      expect(mapShowcaseCatalog(v)).toBeNull();
    }
    expect(withRows([])).toBeNull();
    expect(withRows([null, "x", 5, { key: "bypass2" }])).toBeNull();
  });
  it("default_key ที่ไม่อยู่ในรายการ (ถูกปิด/ผิด/null) = แบบแรกตามลำดับ · อยู่ในรายการ = ตามนั้น", () => {
    for (const dk of ["trinity", "ninja", null, undefined, 5]) {
      const c = withRows([good, SEED_RAW.designs[2]], { default_key: dk });
      expect(c?.defaultId, String(dk)).toBe(dk === "trinity" ? "trinity" : "bypass2");
    }
    expect(withRows([SEED_RAW.designs[2]], { default_key: "bypass2" })?.defaultId).toBe("trinity"); // default ที่ปิดไปแล้วไม่โผล่
  });
});

describe("catalog helpers — แบบที่ไม่อยู่ใน catalog (ปิด) ใช้ไม่ได้ทุกทาง", () => {
  const noTrinity = liveCatalog((rows) => rows.filter((r) => r.key !== "trinity"));
  it("ไม่มีใน designs · find = undefined · price/lead = null · ข้อความ LINE/แถวสรุป = null · ไซซ์ใช้ไม่ได้", () => {
    expect(noTrinity.designs.map((d) => d.id)).not.toContain("trinity");
    expect(findCatalogDesign(noTrinity, "trinity")).toBeUndefined();
    expect(() => getCatalogDesign(noTrinity, "trinity")).toThrow();
    expect(isCatalogDesignId(noTrinity, "trinity")).toBe(false);
    expect(catalogPriceThb(noTrinity, "trinity")).toBeNull();
    expect(catalogLeadDays(noTrinity, "trinity")).toBeNull();
    expect(formatPriceThb(noTrinity, "trinity")).toBeNull();
    const input = { designId: "trinity" as const, choice: { kind: "direct" } as const, size: 55 };
    expect(buildShowcaseLineMessage(input, noTrinity)).toBeNull();
    expect(buildShowcaseLineHref(input, noTrinity)).toBeNull();
    expect(buildShowcaseDetailRows(input, noTrinity)).toBeNull();
    expect(isShowcaseSize(55, "trinity", noTrinity)).toBe(false);
    expect(JSON.stringify(noTrinity)).not.toMatch(/TRINITY|trinity/);
  });
  it("id นอก whitelist ทุกชนิด = undefined/null ไม่ throw (ยกเว้น get)", () => {
    for (const bad of ["", "price", "__proto__", "constructor", "BYPASS2", undefined, null, 890, {}, []]) {
      expect(findCatalogDesign(SEED_CATALOG, bad)).toBeUndefined();
      expect(catalogPriceThb(SEED_CATALOG, bad)).toBeNull();
    }
  });
  it("ไซซ์ตามช่วงใน catalog (เจ้าของแก้ช่วงได้) — ไม่ใช่ช่วงในโค้ด", () => {
    const c = liveCatalog((rows) => rows.map((r) => (r.key === "bar7" ? { ...r, size_min: 52, size_max: 54 } : r)));
    expect(getCatalogDesign(c, "bar7").sizes).toEqual([52, 53, 54]);
    expect(isShowcaseSize(51, "bar7", c)).toBe(false);
    expect(isShowcaseSize(53, "bar7", c)).toBe(true);
    expect(isShowcaseSize(51, "bar7", SEED_CATALOG)).toBe(true);
  });
});

describe("ราคาแหล่งเดียว (H17) — ทุกทางอ่านจาก catalog ตัวเดียว · ค่าเปลี่ยนตาม catalog ไม่ใช่โค้ด", () => {
  const edited = liveCatalog((rows) => rows.map((r, i) => ({ ...r, price_thb: 1200 + i * 10, lead_days: 30 + i })));
  it("วนทุกแบบ: formatPriceThb = LINE = แถวสรุป = catalogPriceThb · ไม่มี 790/890/21 วันหลงเหลือ", () => {
    for (const d of catalogDesigns(edited)) {
      const price = catalogPriceThb(edited, d.id);
      expect(price, d.id).not.toBeNull();
      const label = `${price!.toLocaleString("en-US")} บาท`;
      expect(formatPriceThb(edited, d.id)).toBe(label);
      const input = { designId: d.id, choice: { kind: "direct" } as const, size: d.sizes[0] };
      const msg = buildShowcaseLineMessage(input, edited)!;
      expect(msg).toContain(`ราคา ${label} (${leadTimeLabel(edited, d.id)})`);
      expect(msg).not.toMatch(/\b(790|890)\b|ภายใน 21 วัน/);
      const rows = buildShowcaseDetailRows(input, edited)!;
      expect(rows.find((r) => r.label === SHOWCASE_COPY.summaryPrice)?.value).toBe(label);
      expect(JSON.stringify(rows)).not.toMatch(/\b(790|890)\b/);
    }
  });
  it("lead ต่อแบบตั้งแยกได้ (มติ 1 ธ.ค.)", () => {
    expect(leadTimeLabel(edited, "solitaire")).toBe("พรีออเดอร์ ทำภายใน 30 วัน");
    expect(leadTimeLabel(edited, "bypass2")).toBe("พรีออเดอร์ ทำภายใน 31 วัน");
  });
  it("โค้ดที่ขึ้น production ไม่มีราคา/lead ฝังอยู่ (ตัด comment แล้วค้น 790/890/SHOWCASE_PRICE_THB_BY_DESIGN/SHOWCASE_LEAD_DAYS/ภายใน 21)", () => {
    const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/ .*$/gm, "");
    const walk = (dir: string, out: string[] = []): string[] => {
      if (!existsSync(dir)) return out;
      for (const n of readdirSync(dir)) {
        const p = join(dir, n);
        if (statSync(p).isDirectory()) walk(p, out);
        else if (/\.(ts|tsx)$/.test(n) && !/\.test\.|\.fixture\./.test(n)) out.push(p);
      }
      return out;
    };
    const offenders: string[] = [];
    for (const dir of ["lib/ring-builder/showcase", "lib/ring-builder/save-image", "app/(quiz)/ring-builder", "app/(quiz)/tools", "lib/tools-hub"]) {
      for (const f of walk(join(ROOT, dir))) {
        const src = strip(readFileSync(f, "utf8"));
        if (/\b(790|890)\b|SHOWCASE_PRICE_THB|SHOWCASE_LEAD_DAYS|ภายใน\s*21|21\s*วัน/.test(src)) offenders.push(relative(ROOT, f).replace(/\\/g, "/"));
      }
    }
    expect(offenders).toEqual([]);
  });
  it("fixture ไม่ถูก import จากโค้ดที่ขึ้น production", () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const n of readdirSync(dir)) {
        if (n === "node_modules" || n === ".next" || n.startsWith(".")) continue;
        const p = join(dir, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(n) && !/\.test\.|\.fixture\./.test(n) && /catalog\.fixture/.test(readFileSync(p, "utf8"))) offenders.push(relative(ROOT, p));
      }
    };
    for (const d of ["app", "lib", "components"]) walk(join(ROOT, d));
    expect(offenders).toEqual([]);
  });
});

const MUSIC_NAMES: Record<string, [string, string]> = {
  solitaire: ["Solo · แหวนเม็ดเดี่ยว (1 เม็ด)", "Solo · 1 เม็ด"],
  bypass2: ["Duet · แหวนไขว้ 2 เม็ด", "Duet · ไขว้ 2 เม็ด"],
  trinity: ["Chord · แหวนเรียง 3 เม็ด", "Chord · 3 เม็ด"],
  channel4: ["Beat · แหวนฝังราง 4 เม็ด", "Beat · ราง 4 เม็ด"],
  scroll6: ["Lyric · แหวนลายก้นหอย 6 เม็ด", "Lyric · ก้นหอย 6"],
  channel6: ["Tempo · แหวนฝังราง 6 เม็ด", "Tempo · ราง 6 เม็ด"],
  bar7: ["Scale · แหวนจับเตย 7 เม็ด", "Scale · เตย 7 เม็ด"],
  small7: ["Trill · แหวนแถวเล็ก 7 เม็ด", "Trill · เล็ก 7 เม็ด"],
};

describe("โหมด safe (DB ช้า/ล่ม) — ไม่มีตัวเลขบาท/จำนวนวันที่ใดเลย (H16)", () => {
  const safe = safeCatalog();
  it("ทุกแบบของโค้ด · ชื่อ/ไซซ์/ลำดับ/default เดิม · ไม่มีราคา/lead", () => {
    expect(safe.mode).toBe("safe");
    expect(safe.asOf).toBeNull();
    expect(safe.defaultId).toBe("solitaire");
    expect(safe.designs.map((d) => d.id)).toEqual(golden.order);
    expect([...safe.designs.map((d) => d.id)].sort()).toEqual([...SHOWCASE_DESIGN_IDS].sort());
    for (const g of golden.designs) {
      const d = getCatalogDesign(safe, g.id as never);
      // ชื่อ: เปลี่ยนตามมติ 8 ธ.ค. 69 (0200) — golden before-d2 เก็บชื่อเก่าไว้เป็นประวัติ · ไซซ์ยังต้องเท่า golden
      const nm = MUSIC_NAMES[g.id];
      expect({ name: d.name, shortName: d.shortName, sizes: [...d.sizes] }, g.id).toEqual({ name: nm[0], shortName: nm[1], sizes: g.sizes });
      expect(SAFE_DESIGN_DEFAULTS[g.id as keyof typeof SAFE_DESIGN_DEFAULTS].name).toBe(nm[0]);
    }
    for (const d of safe.designs) {
      expect(d.priceThb).toBeNull();
      expect(d.leadDays).toBeNull();
      expect(catalogPriceThb(safe, d.id)).toBeNull();
      expect(formatPriceThb(safe, d.id)).toBeNull();
      expect(leadTimeLabel(safe, d.id)).toBeNull();
    }
    expect(JSON.stringify(safe)).not.toMatch(/บาท|วัน|"priceThb":\d|"leadDays":\d/);
  });
  it("LINE + แถวสรุป ทุกแบบ: ไม่มี \"…บาท\" / \"…วัน\" · บรรทัดราคา = รอแอดมินยืนยัน · แถวราคา = แอดมินแจ้งราคาทาง LINE", () => {
    for (const d of catalogDesigns(safe)) {
      for (const size of [null, d.sizes[0]]) {
        const input = { designId: d.id, choice: { kind: "direct" } as const, size };
        const msg = buildShowcaseLineMessage(input, safe)!;
        expect(msg, d.id).not.toBeNull();
        expect(msg).not.toMatch(PRICE_RE);
        expect(msg).not.toMatch(DAYS_RE);
        expect(msg).toContain(SHOWCASE_COPY.linePricePending);
        const href = decodeURIComponent(buildShowcaseLineHref(input, safe)!);
        expect(href).not.toMatch(PRICE_RE);
        expect(href).not.toMatch(DAYS_RE);
        const rows = buildShowcaseDetailRows(input, safe)!;
        expect(JSON.stringify(rows)).not.toMatch(PRICE_RE);
        expect(JSON.stringify(rows)).not.toMatch(DAYS_RE);
        expect(rows.find((r) => r.label === SHOWCASE_COPY.summaryPrice)?.value).toBe(SHOWCASE_COPY.priceViaLine);
      }
    }
  });
  it("ข้อความหน้าจอทุกอัน (SHOWCASE_COPY) ที่ใช้ในโหมด safe ไม่มีตัวเลขบาท/วัน", () => {
    for (const t of [SHOWCASE_COPY.priceViaLine, SHOWCASE_COPY.linePricePending, SHOWCASE_COPY.ringClosedNotice, SHOWCASE_COPY.designAnnounceNoPrice("ทดสอบ"), SHOWCASE_COPY.pageDescription]) {
      expect(t).not.toMatch(PRICE_RE);
      expect(t).not.toMatch(DAYS_RE);
    }
  });
});

describe("readShowcaseParams + catalog (§4.5)", () => {
  const closed = liveCatalog((rows) => rows.filter((r) => r.key !== "trinity"));
  it("r = แบบที่ปิด → แบบเริ่มต้นของ catalog + ringUnavailable (ไม่มีชื่อ/ราคาแบบที่ปิดใน params)", () => {
    const p = readShowcaseParams({ r: "trinity" }, closed);
    expect(p.ring).toBe("solitaire");
    expect(p.ringUnavailable).toBe(true);
    expect(JSON.stringify(p)).not.toMatch(/TRINITY|890/);
  });
  it("r ที่เปิด = แบบนั้น ไม่มีแจ้งเตือน · ไม่มี r = default ไม่มีแจ้งเตือน · r ผิดรูป/array/prototype = default + แจ้งเตือน", () => {
    expect(readShowcaseParams({ r: "bar7" }, closed)).toMatchObject({ ring: "bar7", ringUnavailable: false });
    expect(readShowcaseParams({}, closed)).toMatchObject({ ring: "solitaire", ringUnavailable: false });
    for (const r of ["nope", "BAR7", "", "__proto__", ["bar7", "trinity"], "x".repeat(200), 5]) {
      expect(readShowcaseParams({ r }, closed), String(r)).toMatchObject({ ring: "solitaire", ringUnavailable: true });
    }
  });
  it("เจ้าของเปลี่ยน default → ลิงก์ที่ไม่มี r เปิดแบบใหม่ (Q4) · ลิงก์ที่มี r ยังเปิดแบบเดิม", () => {
    const c = liveCatalog((rows) => rows, "bypass2");
    expect(readShowcaseParams({}, c).ring).toBe("bypass2");
    expect(readShowcaseParams({ r: "solitaire" }, c).ring).toBe("solitaire");
    expect(emptyShowcaseParams(c).ring).toBe("bypass2");
  });
  it("c ของแบบแถว parse กับแบบที่ได้จริง (r ที่ปิดตกไป default แล้ว c ตามจำนวนเม็ดของ default)", () => {
    expect(readShowcaseParams({ r: "trinity", c: "g.a.c" }, closed).ownSlots).toBeNull(); // default = เม็ดเดี่ยว (1 เม็ด) — c 3 ตัวไม่ตรง = ยังไม่เลือก
    expect(readShowcaseParams({ r: "trinity", c: "g" }, closed).ownSlots).toEqual(["garnet"]);
    expect(readShowcaseParams({ r: "bar7", c: "g.a.c.p.b.z.g" }, closed).ownSlots).toHaveLength(7);
  });
});
