// @vitest-environment jsdom
// โทแพซขาว (w / white_topaz): ภาพใช้ชุดของ CZ ขาว แต่ชื่อต้องไม่สลับกัน (จอ · LINE · ภาพที่บันทึก)
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GEM_QUIZ_STONES } from "@/lib/gem-quiz/config";
import { SEED_CATALOG } from "@/lib/ring-builder/testing/catalog.fixture";
import { buildShowcaseDetailRows } from "@/lib/ring-builder/showcase/detail-rows";
import { buildShowcaseLineMessage, type ShowcaseChoice } from "@/lib/ring-builder/showcase/line-message";
import { buildShowcaseUrl, parseGemParam, parseTableParam, readShowcaseParams } from "@/lib/ring-builder/showcase/quiz-link";
import { slotTints, CZ_TINT } from "@/lib/ring-builder/viewer/gem-colors";
import { RingShowcaseClient } from "./RingShowcaseClient";

// jsdom ไม่มี WebGL: แทนเวที 3D ด้วยกล่องที่โชว์ aria-label ที่หน้าส่งให้
vi.mock("./_components/RingStage", () => ({ RingStage: ({ ariaLabel }: { ariaLabel: string }) => <div data-testid="stage">{ariaLabel}</div> }));

const read = (q: Record<string, string>, catalog = SEED_CATALOG) => readShowcaseParams(q, catalog);
const single = (code: "white_topaz" | "cz"): ShowcaseChoice => ({ kind: "ownSlots", codes: [code] });
/** ปิด solitaire แล้วตั้งแบบเริ่มต้นเป็น id */
const closedSolitaire = (id: "trinity" | "bypass2") => ({ ...SEED_CATALOG, defaultId: id, designs: SEED_CATALOG.designs.filter((d) => d.id !== "solitaire") });

describe("โทแพซขาว", () => {
  afterEach(cleanup);
  it("ลิงก์จากผลดวง ?c=w&d=own&r=solitaire เปิดได้ · จอเรียกโทแพซขาว · URL คงเดิม", () => {
    const params = read({ c: "w", d: "own", r: "solitaire" });
    expect(params.ownSlots).toEqual(["white_topaz"]);
    render(<RingShowcaseClient catalog={SEED_CATALOG} params={params} />);
    expect(screen.getByRole("radio", { name: "โทแพซขาว" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "CZ ขาว" })).toHaveAttribute("aria-checked", "false");
    expect(window.location.search).toBe("?c=w&d=own&r=solitaire");
    // สรุปคำสั่ง (ปุ่มตัวเลือก "CZ ขาว" ยังอยู่บนจอ จึงตรวจเฉพาะสรุป)
    const summary = document.querySelector("dl")!.textContent;
    expect(summary).toContain("โทแพซขาว");
    expect(summary).not.toContain("CZ");
  });

  it("LINE + แถวของภาพที่บันทึก: โทแพซไม่เป็น CZ และ CZ ไม่เป็นโทแพซ", () => {
    for (const [code, name, other] of [["white_topaz", "โทแพซขาว", "CZ"], ["cz", "CZ ขาว", "โทแพซ"]] as const) {
      const input = { designId: "solitaire" as const, choice: single(code), size: null };
      for (const out of [buildShowcaseLineMessage(input, SEED_CATALOG)!, JSON.stringify(buildShowcaseDetailRows(input, SEED_CATALOG))]) {
        expect(out).toContain(name);
        expect(out).not.toContain(other);
      }
    }
  });

  it("ไขว้ white_topaz.cz: ชื่อถูกตำแหน่ง · URL เขียนกลับเหมือนเดิม", () => {
    const own = read({ c: "white_topaz.cz", d: "own", r: "bypass2" }).own!;
    expect(own).toEqual({ top: "white_topaz", bottom: "cz" });
    const msg = buildShowcaseLineMessage({ designId: "bypass2", choice: { kind: "own", ...own }, size: null }, SEED_CATALOG)!;
    expect(msg).toContain("(เม็ดบน): โทแพซขาว");
    expect(msg).toContain("(เม็ดล่าง): CZ ขาว");
    expect(buildShowcaseUrl({ table: null, intention: null, legacyTop3: null, own, active: "own", recIndex: 1, ring: "bypass2" })).toBe(
      "/ring-builder?c=white_topaz.cz&d=own&r=bypass2"
    );
  });

  it.each([
    ["white_topaz.cz", "โทแพซขาว", "CZ ขาว"],
    ["cz.white_topaz", "CZ ขาว", "โทแพซขาว"],
  ])("ไขว้บนจอ c=%s: aria ของเวทีและตัวเลือกไม่สลับชื่อ", (c, top, bottom) => {
    render(<RingShowcaseClient catalog={SEED_CATALOG} params={read({ c, d: "own", r: "bypass2" })} />);
    const aria = screen.getByTestId("stage").textContent;
    expect(aria).toContain(`(เม็ดบน) ${top}`);
    expect(aria).toContain(`(เม็ดล่าง) ${bottom}`);
    const checked = screen.getAllByRole("radiogroup").flatMap((g) => within(g).queryAllByRole("radio", { checked: true, name: /โทแพซขาว|CZ ขาว/ }));
    expect(checked.map((r) => r.getAttribute("aria-label"))).toEqual([top, bottom]);
  });

  it("แถวผสม w.z.w: LINE แยกชื่อรายเม็ด ไม่รวมช่วง", () => {
    const codes = read({ c: "w.z.w", d: "own", r: "trinity" }).ownSlots!;
    const msg = buildShowcaseLineMessage({ designId: "trinity", choice: { kind: "ownSlots", codes }, size: null }, SEED_CATALOG)!;
    expect(msg).toContain("เม็ด 1: โทแพซขาว");
    expect(msg).toContain("เม็ด 2: CZ ขาว");
    expect(msg).toContain("เม็ด 3: โทแพซขาว");
  });

  it("solitaire ถูกปิด: c=w เติมทุกเม็ดของแบบเริ่มต้น (แถว และไขว้)", () => {
    const link = { c: "w", d: "own", r: "solitaire" };
    expect(read(link, closedSolitaire("trinity")).ownSlots).toEqual(Array(3).fill("white_topaz"));
    expect(read(link, closedSolitaire("bypass2")).own).toEqual({ top: "white_topaz", bottom: "white_topaz" });
  });

  it("ภาพ 3D ใช้สีชุด CZ · t/g ไม่รับ · เกมยังมีพลอย 5 ชนิด", () => {
    expect(slotTints("solitaire", ["white_topaz"])).toEqual([CZ_TINT]);
    expect(parseTableParam("gaw.acp.cpb.bgc.pab.gpa")).toBeNull();
    expect(parseGemParam("white_topaz.garnet.citrine")).toBeNull();
    expect(GEM_QUIZ_STONES).toHaveLength(5);
  });
});
