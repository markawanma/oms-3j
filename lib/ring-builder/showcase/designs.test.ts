// D1.2/D1.3 — designs.ts (8 แบบ) + param `r` + URL ไขว้ byte เดิม + designTints + เชื่อม 3D↔ข้อมูลลูกค้า (Z1 · Z3 · Z7 · ต้องไม่พัง)
import { describe, expect, it } from "vitest";
import { GEM_QUIZ_STONE_CODES } from "@/lib/gem-quiz/config";
import { RING_BUILDER_SIZES } from "../config";
import { CZ_TINT, designTints, ringTints, stoneTint } from "../viewer/gem-colors";
import { ROW_PRESETS } from "../viewer/row-presets";
import { SHOWCASE_RING_IDS, getShowcaseRing } from "../viewer/showcase-rings";
import { SHOWCASE_DESIGN_IDS, gemSlotCount, isShowcaseDesignId, isSingleStone, mainIndexes, ownSlotCount, placementNote, roleMainLabel, roleSubLabel } from "./designs";
import { INTENTION_CODES, buildShowcaseHref, buildShowcaseUrl, parseDesignIdParam, readShowcaseParams, type IntentionTable, type OwnGems } from "./quiz-link";
import { catalogSizeRange, findCatalogDesign, getCatalogDesign } from "./catalog";
import { SEED_CATALOG, SEED_DESIGNS } from "../testing/catalog.fixture";

const GOOD_T = "gac.acp.cpb.bgc.pab.gpa";
const table = (): IntentionTable => {
  const groups = GOOD_T.split(".");
  const L: Record<string, string> = { g: "garnet", a: "amethyst", c: "citrine", p: "peridot", b: "blue_topaz" };
  return Object.fromEntries(INTENTION_CODES.map((c, i) => [c, groups[i].split("").map((l) => L[l])])) as unknown as IntentionTable;
};

describe("designs.ts — ข้อมูลฝั่งลูกค้า", () => {
  it("8 แบบ เรียงตามจำนวนเม็ดน้อย→มาก (เจ้าของสั่ง 24 พ.ย.) เท่ากันคงลำดับเดิม · ตรงกับโมเดล 3D ทีละ id", () => {
    expect(SEED_DESIGNS.map((d) => d.id)).toEqual(["solitaire", "bypass2", "trinity", "channel4", "scroll6", "channel6", "bar7", "small7"]);
    const counts = SEED_DESIGNS.map(ownSlotCount);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect([...SHOWCASE_DESIGN_IDS].sort()).toEqual([...SHOWCASE_RING_IDS].sort());
    expect(SEED_DESIGNS.map((d) => d.shortName)).toEqual(["เม็ดเดี่ยว (1 เม็ด)", "ไขว้ 2 เม็ด", "TRINITY 3 เม็ด", "ฝังล็อค 4 เม็ด", "ก้นหอย 6 เม็ด", "ฝังล็อค 6 เม็ด", "เตย 7 เม็ด", "แถวเล็ก 7 เม็ด"]);
  });
  it("แบบเริ่มต้น (มติ 1 ธ.ค. 69) = เม็ดเดี่ยว ผ่าน SEED_CATALOG.defaultId ไม่ใช่ SEED_DESIGNS[0] — ไขว้ไม่ใช่ค่าเริ่มต้นอีกแล้ว", () => {
    expect(SEED_DESIGNS[0].id).toBe("solitaire");
    expect(SEED_CATALOG.defaultId).toBe("solitaire");
    expect(SEED_CATALOG.defaultId).not.toBe("bypass2");
  });
  it("จำนวนเม็ด/เม็ดหลักตรงกับพารามิเตอร์ 3D และเรขาคณิตจริง (ไขว้ 4 เม็ดในโมเดล = พลอยไข่ 2 + CZ 2)", () => {
    for (const d of SEED_DESIGNS) {
      const ring = getShowcaseRing(d.id);
      expect(ring.gems.length).toBe(gemSlotCount(d));
      if (d.layout.kind === "row") {
        // เม็ดเดี่ยวไม่อยู่ใน ROW_PRESETS (generator แยก solitaire-ring.ts) — จำนวนเม็ดล็อกด้วย gems.length ข้างบนแล้ว
        if (d.id !== "solitaire") expect(d.layout.stoneCount).toBe(ROW_PRESETS[d.id as keyof typeof ROW_PRESETS].stoneCount);
        expect(d.mainCount).toBe(mainIndexes(d.layout.stoneCount).length);
        expect(d.extraCz).toBe(0); // มติ 9 พ.ย.: พลอยทุกเม็ดในวงขนาดเท่ากัน — ไม่มี CZ เล็กในแบบแถว
      } else {
        expect(d.mainCount).toBe(1);
        expect(d.extraCz).toBe(2);
      }
    }
  });
  it("ตำแหน่ง: ไขว้ บน/ล่าง · คี่ เม็ดกลาง · คู่ เม็ดกลาง 2 เม็ด · เสริม = เม็ดข้าง", () => {
    expect(getCatalogDesign(SEED_CATALOG, "bypass2").positions).toEqual({ main: "เม็ดบน", sub: "เม็ดล่าง" });
    for (const id of ["trinity", "bar7", "small7"] as const) expect(getCatalogDesign(SEED_CATALOG, id).positions).toEqual({ main: "เม็ดกลาง", sub: "เม็ดข้าง" });
    for (const id of ["scroll6", "channel4", "channel6"] as const) expect(getCatalogDesign(SEED_CATALOG, id).positions).toEqual({ main: "เม็ดกลาง 2 เม็ด", sub: "เม็ดข้าง" });
    expect(roleMainLabel(getCatalogDesign(SEED_CATALOG, "trinity"))).toBe("พลอยหลัก (เม็ดกลาง)");
    expect(roleSubLabel(getCatalogDesign(SEED_CATALOG, "bypass2"))).toBe("พลอยเสริม (เม็ดล่าง)");
  });
  it("placementNote: ไขว้ = ข้อความเดิม (เรียงคำใหม่) มี CZ เล็ก 2 เม็ด · แบบแถว ไม่มีประโยค CZ · ไม่มี บน/ล่าง กับแบบแถว", () => {
    expect(placementNote(getCatalogDesign(SEED_CATALOG, "bypass2"))).toBe("เม็ดบน = พลอยหลัก · เม็ดล่าง = พลอยเสริม · CZ เล็ก 2 เม็ดมาพร้อมแหวน");
    expect(placementNote(getCatalogDesign(SEED_CATALOG, "trinity"))).toBe("เม็ดกลาง = พลอยหลัก · เม็ดข้างที่เหลือ = พลอยเสริม");
    expect(placementNote(getCatalogDesign(SEED_CATALOG, "channel4"))).toBe("เม็ดกลาง 2 เม็ด = พลอยหลัก · เม็ดข้างที่เหลือ = พลอยเสริม");
    for (const d of SEED_DESIGNS.filter((x) => x.layout.kind === "row" && !isSingleStone(x))) {
      expect(placementNote(d)).not.toMatch(/บน|ล่าง|CZ/);
    }
    // เม็ดเดี่ยว: ไม่มีหลัก/เสริมให้อธิบาย → null (PlacementNote ไม่ render)
    expect(placementNote(getCatalogDesign(SEED_CATALOG, "solitaire"))).toBeNull();
  });
  it("ไซซ์: ไขว้ 55–58 · แบบแถว 50–60 · ต่อเนื่อง · อยู่ในช่วงร้าน", () => {
    for (const d of SEED_DESIGNS) {
      const { min, max } = catalogSizeRange(SEED_CATALOG, d.id);
      expect([...d.sizes]).toEqual(Array.from({ length: max - min + 1 }, (_, i) => min + i));
      expect(min).toBeGreaterThanOrEqual(RING_BUILDER_SIZES.min);
      expect(max).toBeLessThanOrEqual(RING_BUILDER_SIZES.max);
    }
    expect(catalogSizeRange(SEED_CATALOG, "bypass2")).toEqual({ min: 55, max: 58 });
    expect(catalogSizeRange(SEED_CATALOG, "scroll6")).toEqual({ min: 50, max: 60 });
  });
  it("Z3/Z7: ไม่มีช่องราคา/lead days/มม./น้ำหนัก ในข้อมูลลูกค้า · ไม่มีคำว่าเพชร · ชื่อไม่ซ้ำ", () => {
    for (const d of SEED_DESIGNS) {
      expect(Object.keys(d).sort()).toEqual(["extraCz", "id", "layout", "mainCount", "name", "positions", "shortName", "sizes"]);
      expect(JSON.stringify(d)).not.toMatch(/เพชร|price|lead|mm|gram|กรัม|บาท/i);
    }
    expect(new Set(SEED_DESIGNS.map((d) => d.name)).size).toBe(8);
    expect(new Set(SEED_DESIGNS.map((d) => d.shortName)).size).toBe(8);
  });
  it("isShowcaseDesignId/findShowcaseDesign: whitelist เป๊ะ (proto/ตัวพิมพ์ใหญ่/ช่องว่าง = ไม่ผ่าน)", () => {
    for (const id of SHOWCASE_DESIGN_IDS) {
      expect(isShowcaseDesignId(id)).toBe(true);
      expect(findCatalogDesign(SEED_CATALOG, id)?.id).toBe(id);
    }
    for (const bad of ["", "BYPASS2", " bypass2", "__proto__", "constructor", "toString", "bypass3", null, undefined, 1, {}, [], ["bypass2"]]) {
      expect(isShowcaseDesignId(bad)).toBe(false);
      expect(findCatalogDesign(SEED_CATALOG, bad)).toBeUndefined();
    }
  });
});

describe("D1.3 — แบบที่ 8 เม็ดเดี่ยว", () => {
  it("solitaire: row 1 เม็ด · เม็ดกลาง 1 · ไซซ์ 50–60 · ไม่มี CZ เล็ก · isSingleStone เฉพาะแบบนี้", () => {
    const d = getCatalogDesign(SEED_CATALOG, "solitaire");
    expect(d.layout).toEqual({ kind: "row", stoneCount: 1 });
    expect(d.mainCount).toBe(1);
    expect(d.extraCz).toBe(0);
    expect(catalogSizeRange(SEED_CATALOG, "solitaire")).toEqual({ min: 50, max: 60 });
    expect(gemSlotCount(d)).toBe(1);
    expect(mainIndexes(1)).toEqual([0]);
    expect(SEED_DESIGNS.filter(isSingleStone).map((x) => x.id)).toEqual(["solitaire"]);
    expect(d.name).toBe("เม็ดเดี่ยว (1 เม็ด)"); // เจ้าของตั้งชื่อแล้ว 24 พ.ย.
  });
  it("designTints('solitaire') ยาว 1 · สลับแบบไปมา: tints ยาวเท่าเม็ดของแบบเสมอ", () => {
    expect(designTints("solitaire", "garnet", "citrine")).toHaveLength(1);
    expect(designTints("solitaire", null, null)).toEqual([CZ_TINT]);
    expect(designTints("solitaire", "garnet", "citrine")[0]).toEqual(stoneTint("garnet"));
  });
});

describe("Z1 — param `r`", () => {
  it("id ถูก 8 ตัว → ผ่าน", () => {
    for (const id of SHOWCASE_DESIGN_IDS) expect(parseDesignIdParam(id)).toBe(id);
  });
  it("นอก whitelist / ยาว > 64 / array (key ซ้ำ) / __proto__ / HTML / ตัวพิมพ์ใหญ่ → null ไม่ throw", () => {
    const bad: unknown[] = [
      undefined,
      "",
      "BYPASS2",
      "Trinity",
      " trinity",
      "trinity ",
      "trinity\n",
      "__proto__",
      "constructor",
      "toString",
      "<script>alert(1)</script>",
      "x".repeat(65),
      "x".repeat(10_000),
      ["trinity"],
      ["trinity", "bar7"],
      1,
      null,
      {},
    ];
    for (const raw of bad) expect(parseDesignIdParam(raw)).toBeNull();
  });
  it("readShowcaseParams: r ผิด/ไม่มี = เม็ดเดี่ยว · r ถูก (รวม bypass2) = แบบนั้น · ไม่กระทบ key อื่น", () => {
    expect(readShowcaseParams({}, SEED_CATALOG).ring).toBe("solitaire");
    expect(readShowcaseParams({ r: "nope" }, SEED_CATALOG).ring).toBe("solitaire");
    expect(readShowcaseParams({ r: "__proto__" }, SEED_CATALOG).ring).toBe("solitaire");
    expect(readShowcaseParams({ r: "constructor" }, SEED_CATALOG).ring).toBe("solitaire");
    expect(readShowcaseParams({ r: "BYPASS2" }, SEED_CATALOG).ring).toBe("solitaire");
    expect(readShowcaseParams({ r: "" }, SEED_CATALOG).ring).toBe("solitaire");
    expect(readShowcaseParams({ r: ["small7", "bar7"] }, SEED_CATALOG).ring).toBe("solitaire");
    expect(readShowcaseParams({ r: "bypass2" }, SEED_CATALOG).ring).toBe("bypass2");
    expect(readShowcaseParams({ r: "small7" }, SEED_CATALOG).ring).toBe("small7");
    const p = readShowcaseParams({ t: GOOD_T, i: "love", q: "love", c: "garnet.citrine", d: "own", r: "scroll6" }, SEED_CATALOG);
    expect(p).toMatchObject({ intention: "love", answered: "love", own: { top: "garnet", bottom: "citrine" }, design: "own", ring: "scroll6" });
  });
  it("?price= ?size= ?design= ไม่มีผล", () => {
    const p = readShowcaseParams({ price: "1", size: "50", design: "trinity" }, SEED_CATALOG);
    expect(p.ring).toBe("solitaire");
  });
});

describe("URL — เขียน r ทุกแบบเมื่อมี ring (รวมเม็ดเดี่ยว/ไขว้) · r ต่อท้ายสุด · ไม่ส่ง ring = ไม่มี r", () => {
  const owns: (OwnGems | null)[] = [null, { top: "garnet", bottom: "citrine" }];
  const states = () => {
    const out: Parameters<typeof buildShowcaseUrl>[0][] = [];
    for (const withTable of [false, true])
      for (const own of owns)
        for (const active of ["rec", "own"] as const)
          for (const recIndex of [1, 2, 3] as const) out.push({ table: withTable ? table() : null, intention: withTable ? ("love" as const) : null, legacyTop3: null, own, active, recIndex });
    return out;
  };
  it("ไม่ส่ง ring → ไม่มี r= (CTA quiz / ลิงก์ที่ไม่ระบุแบบ = แบบเริ่มต้น)", () => {
    for (const s of states()) expect(buildShowcaseUrl(s)).not.toMatch(/[?&]r=/);
  });
  it("ทุกแบบ (รวม bypass2 และ solitaire) × ทุกสถานะ: มี r=<id> ต่อท้ายสุด · ส่วนอื่นเหมือนไม่ส่ง ring เป๊ะ (ไม่เพิ่ม key อื่น) · parse กลับได้แบบเดิม", () => {
    for (const id of SHOWCASE_DESIGN_IDS)
      for (const s of states()) {
        const base = buildShowcaseUrl(s);
        const url = buildShowcaseUrl({ ...s, ring: id });
        expect(url).toBe(`${base}${base.includes("?") ? "&" : "?"}r=${id}`);
        const back = readShowcaseParams(Object.fromEntries(new URL(url, "https://x.test").searchParams), SEED_CATALOG);
        expect(back.ring).toBe(id);
        expect(back.own).toEqual(s.own);
        expect(Array.from(new URL(url, "https://x.test").searchParams.keys()).filter((k) => !["t", "i", "q", "g", "c", "d", "r"].includes(k))).toEqual([]);
      }
  });
  it("เลือกไขว้ → URL มี r=bypass2 (ไม่งั้นรีโหลดแล้วเปิดเม็ดเดี่ยว)", () => {
    expect(buildShowcaseUrl({ table: null, intention: null, legacyTop3: null, own: null, active: "rec", recIndex: 1, ring: "bypass2" })).toBe("/ring-builder?r=bypass2");
    expect(buildShowcaseUrl({ table: null, intention: null, legacyTop3: null, own: null, active: "rec", recIndex: 1, ring: "solitaire" })).toBe("/ring-builder?r=solitaire");
  });
  it("CTA ของ quiz ไม่ใส่ r → ลงแบบเริ่มต้น (เม็ดเดี่ยว) · URL เท่าเดิม", () => {
    expect(buildShowcaseHref({ intention: "career", table: table() })).toBe(`/ring-builder?t=${GOOD_T}&i=career&q=career`);
    expect(readShowcaseParams({ t: GOOD_T, i: "career", q: "career" }, SEED_CATALOG).ring).toBe("solitaire");
  });
  it("แบบอื่น: r วาง 'ท้ายสุด' ต่อจาก d และ parse กลับได้ครบทุกแบบ × สถานะ", () => {
    for (const id of SHOWCASE_DESIGN_IDS.filter((x) => x !== SEED_CATALOG.defaultId))
      for (const own of owns)
        for (const active of ["rec", "own"] as const)
          for (const recIndex of [1, 2, 3] as const) {
            const url = buildShowcaseUrl({ table: table(), intention: "wealth", answered: "wealth", legacyTop3: null, own, active, recIndex, ring: id });
            expect(url.endsWith(`&r=${id}`)).toBe(true);
            expect(url).toMatch(/^\/ring-builder\?[a-z0-9_.=&-]+$/);
            const back = readShowcaseParams(Object.fromEntries(new URL(url, "https://x.test").searchParams), SEED_CATALOG);
            expect(back.ring).toBe(id);
            expect(back.own).toEqual(own);
          }
    expect(buildShowcaseUrl({ table: null, intention: null, legacyTop3: null, own: null, active: "rec", recIndex: 1, ring: "trinity" })).toBe("/ring-builder?r=trinity");
    expect(buildShowcaseUrl({ table: null, intention: null, legacyTop3: null, own: null, active: "rec", recIndex: 1, ring: "bypass2" })).toBe("/ring-builder?r=bypass2");
  });
  it("ring ที่ไม่ผ่าน whitelist ไม่ถูกเขียนลง URL", () => {
    for (const bad of ["__proto__", "<b>", "BYPASS2", "x".repeat(500), 1, null, {}]) {
      expect(buildShowcaseUrl({ table: null, intention: null, legacyTop3: null, own: null, active: "rec", recIndex: 1, ring: bad as never })).toBe("/ring-builder");
    }
  });
  it("ลิงก์เก่า (g / t,i,q,c,d โดยไม่มี r) เปิดแบบเริ่มต้น = เม็ดเดี่ยว · ค่าอื่นยังอ่านได้ ไม่ throw (c ของไขว้ถูกทิ้งเฉพาะ ownSlots)", () => {
    for (const sp of [{ g: "garnet.citrine.peridot" }, { t: GOOD_T, i: "love", q: "love" }, { t: GOOD_T, i: "calm", q: "love", c: "garnet.citrine", d: "own" }, {}]) {
      expect(readShowcaseParams(sp, SEED_CATALOG).ring).toBe("solitaire");
    }
    const old = readShowcaseParams({ t: GOOD_T, i: "calm", q: "love", c: "garnet.citrine", d: "own" }, SEED_CATALOG);
    expect(old.ownSlots).toBeNull(); // c ไขว้ (รหัสเต็ม 2 ตัว) ไม่แปลเป็นสีเม็ดเดี่ยว
    expect(old).toMatchObject({ intention: "calm", answered: "love", design: "own" });
  });
});

describe("designTints — สีพลอยตามแบบ", () => {
  it("ไขว้ = ringTints เดิมเป๊ะ (ทุกชนิด × ทุกชนิด + null)", () => {
    const codes = [null, ...GEM_QUIZ_STONE_CODES];
    for (const a of codes) for (const b of codes) expect(designTints("bypass2", a, b)).toEqual(ringTints(a, b));
  });
  it("ทุกแบบ: ยาวเท่าจำนวนเม็ดของโมเดล · เม็ดกลาง = พลอยหลัก ที่เหลือ = พลอยเสริม", () => {
    for (const d of SEED_DESIGNS) {
      const t = designTints(d.id, "garnet", "peridot");
      expect(t).toHaveLength(getShowcaseRing(d.id).gems.length);
      if (d.layout.kind === "row") {
        const mains = new Set(mainIndexes(d.layout.stoneCount));
        t.forEach((tint, i) => expect(tint).toEqual(mains.has(i) ? stoneTint("garnet") : stoneTint("peridot")));
        expect(t.some((x) => x.cz)).toBe(false); // ไม่มี CZ เล็กในแบบแถว
      } else {
        expect(t.slice(2)).toEqual([CZ_TINT, CZ_TINT]);
      }
    }
  });
  it("null = CZ ขาวทุกเม็ดของแถว · id ผิด = throw", () => {
    expect(designTints("channel6", null, null).every((x) => x.cz)).toBe(true);
    expect(() => designTints("nope" as never, null, null)).toThrow();
    expect(() => designTints("__proto__" as never, null, null)).toThrow();
  });
});
