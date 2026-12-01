// @vitest-environment jsdom
// D1.1 (design §9.6): Y3 ราคาคงที่ 25 คู่ · Y4 ข้อความคู่ · Y6 ป้ายตามที่มา · Y7 LINE ตามโหมด · สลับโหมดค่าอยู่ครบ · URL เขียนกลับ · ไม่มี "เพชร"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { GEM_QUIZ_PAIRS, GEM_QUIZ_STONES } from "@/lib/gem-quiz/config";
import { parseTableParam, readShowcaseParams, type IntentionTable, type ShowcaseParams } from "@/lib/ring-builder/showcase/quiz-link";
import { formatPriceThb } from "@/lib/ring-builder/showcase/config";
import RingShowcasePage from "./page";
import { RingShowcaseClient } from "./RingShowcaseClient";
import { catalogPriceThb } from "@/lib/ring-builder/showcase/catalog";
import { SEED_CATALOG, EMPTY_SHOWCASE_PARAMS as DEFAULT_SHOWCASE_PARAMS } from "@/lib/ring-builder/testing/catalog.fixture";

// D2 P2: page.tsx อ่าน catalog จาก DB — เทสต์ UI ใช้ SEED_CATALOG (ค่าเท่า seed 0197) แทนการยิง DB · เคส DB ล่ม/ปิดแบบ อยู่ RingShowcase.d2-catalog.test.tsx
vi.mock("@/lib/ring-builder/showcase/catalog-server", async () => {
  const { SEED_CATALOG } = await import("@/lib/ring-builder/testing/catalog.fixture");
  return { getShowcaseCatalog: async () => SEED_CATALOG };
});
// มติ 1 ธ.ค. 69: แบบเริ่มต้น = เม็ดเดี่ยว — test ชุดนี้ออกแบบมาบนไขว้ จึงระบุ ring=bypass2 ชัดเจน (ไม่ผ่อน assertion)
const EMPTY_SHOWCASE_PARAMS: import("@/lib/ring-builder/showcase/quiz-link").ShowcaseParams = { ...DEFAULT_SHOWCASE_PARAMS, ring: "bypass2" };

afterEach(cleanup);
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null as never);
  window.history.replaceState(null, "", "/ring-builder");
});

const TABLE = parseTableParam("gac.acp.cpb.bgc.pab.gpa") as IntentionTable;
const QUIZ: ShowcaseParams = { ...EMPTY_SHOWCASE_PARAMS, table: TABLE, intention: "love" };
const user = () => userEvent.setup();

function lineMessage(): string {
  const href = screen.getByRole("link", { name: /ส่งให้แอดมินทาง LINE/ }).getAttribute("href") ?? "";
  return decodeURIComponent(href.slice(href.indexOf("/?") + 2));
}
const modeRadio = (name: string) => screen.getByRole("radio", { name });
const gemRow = (name: string) => within(screen.getByRole("radiogroup", { name }));

describe("Y6: ป้ายตามที่มา", () => {
  it("t+i เรื่องที่ตอบ → 'จากผลแบบทดสอบของคุณ' + 'อันดับ n จากแบบทดสอบ'", () => {
    render(<RingShowcaseClient catalog={SEED_CATALOG} params={QUIZ} />);
    expect(screen.getByText("จากผลแบบทดสอบของคุณ")).toBeInTheDocument();
    expect(screen.getAllByText(/จากแบบทดสอบ/).length).toBe(3);
  });
  it("i เดี่ยว → ไม่มีคำว่า 'จากแบบทดสอบ' เลย", () => {
    const { container } = render(<RingShowcaseClient catalog={SEED_CATALOG} params={{ ...EMPTY_SHOWCASE_PARAMS, intention: "calm" }} />);
    expect(container.textContent).not.toContain("จากแบบทดสอบ");
    expect(container.textContent).not.toContain("จากผลแบบทดสอบ");
    expect(screen.getByText("จัดอันดับตามเรื่องที่เลือก ไม่ใช่ผลแบบทดสอบ")).toBeInTheDocument();
    expect(screen.getAllByText(/ในเรื่องนี้/).length).toBe(3);
  });
  it("เปลี่ยนเรื่อง → ป้ายเปลี่ยน · กลับมาเรื่องเดิม → ป้ายแรกกลับมา · URL เก็บ t+q เสมอ", async () => {
    const u = user();
    const { container } = render(<RingShowcaseClient catalog={SEED_CATALOG} params={QUIZ} />);
    await u.click(screen.getByRole("button", { name: "เปลี่ยน" }));
    await u.click(screen.getByRole("radio", { name: "การเงิน & โอกาส" }));
    expect(container.textContent).not.toContain("จากแบบทดสอบ");
    expect(window.location.search).toBe("?t=gac.acp.cpb.bgc.pab.gpa&i=wealth&q=love&r=bypass2"); // เก็บ t + q → reload ได้ชุดเดิม ป้ายตัดสินจาก i === q
    await u.click(screen.getByRole("button", { name: "เปลี่ยน" }));
    await u.click(screen.getByRole("radio", { name: "ความรัก & เสน่ห์" }));
    expect(screen.getByText("จากผลแบบทดสอบของคุณ")).toBeInTheDocument();
    expect(window.location.search).toContain("t=gac.acp.cpb.bgc.pab.gpa&i=love");
  });
  it("BUG-1: reload/แชร์หลังเปลี่ยนเรื่อง → อันดับ t[i] ชุดเดิม + ป้าย 'ในเรื่องนี้' (ไม่อ้าง quiz)", async () => {
    const u = user();
    const first = render(<RingShowcaseClient catalog={SEED_CATALOG} params={QUIZ} />);
    await u.click(screen.getByRole("button", { name: "เปลี่ยน" }));
    await u.click(screen.getByRole("radio", { name: "การเงิน & โอกาส" }));
    const before = lineMessage();
    const sp = Object.fromEntries(new URLSearchParams(window.location.search));
    first.unmount();
    const { container } = render(<RingShowcaseClient catalog={SEED_CATALOG} params={readShowcaseParams(sp, SEED_CATALOG)} />);
    expect(lineMessage()).toBe(before);
    expect(container.textContent).not.toContain("จากแบบทดสอบ");
    expect(screen.getAllByText(/ในเรื่องนี้/).length).toBe(3);
  });
  it("ลิงก์ t+i ที่ไม่มี q → ถือ q=i ตอนโหลดแรก (ป้าย 'จากแบบทดสอบ' ยังขึ้น)", () => {
    const params = readShowcaseParams({ t: "gac.acp.cpb.bgc.pab.gpa", i: "love" }, SEED_CATALOG);
    expect(params.answered).toBeNull();
    render(<RingShowcaseClient catalog={SEED_CATALOG} params={params} />);
    expect(screen.getByText("จากผลแบบทดสอบของคุณ")).toBeInTheDocument();
    expect(window.location.search).toContain("&q=love");
  });
  it("ลิงก์ g เดิม: ไม่มีข้อความ basis (เหมือน D1) แต่ป้ายการ์ดจากแบบทดสอบ · กดเลือกเรื่อง → ถอด g", async () => {
    const u = user();
    render(<RingShowcaseClient catalog={SEED_CATALOG} params={{ ...EMPTY_SHOWCASE_PARAMS, top3: ["garnet", "citrine", "peridot"] }} />);
    expect(screen.getAllByText(/จากแบบทดสอบ/).length).toBe(3);
    expect(window.location.search).toBe("?g=garnet.citrine.peridot&r=bypass2");
    await u.click(screen.getByRole("radio", { name: "ความสงบ & การปกป้อง" }));
    expect(screen.queryAllByText(/จากแบบทดสอบ/).length).toBe(0);
    expect(window.location.search).toBe("?i=calm&r=bypass2");
  });
  it("เข้าตรง: ไม่มีการ์ดแบบ · มีข้อความเลือกเรื่อง · เลือกเรื่อง → ได้แบบ 1/2/3 ป้าย 'ในเรื่องนี้'", async () => {
    const u = user();
    render(<RingShowcaseClient catalog={SEED_CATALOG} params={EMPTY_SHOWCASE_PARAMS} />);
    expect(screen.getByText("เลือกเรื่องด้านบนเพื่อดูแบบแนะนำ")).toBeInTheDocument();
    await u.click(screen.getByRole("radio", { name: "งาน & ความสำเร็จ" }));
    const cards = within(screen.getByRole("radiogroup", { name: "พลอยที่คุณเลือกได้" })).getAllByRole("radio");
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveTextContent("อันดับ 1 ในเรื่องนี้");
    expect(modeRadio("แบบแนะนำ")).toHaveAttribute("aria-checked", "true");
  });
});

describe("โหมดเลือกพลอยเอง", () => {
  it("สลับโหมด: seed จากแบบที่ดูอยู่ · สลับกลับค่าแนะนำอยู่ครบ · ไม่ล้างฝั่งตรงข้าม", async () => {
    const u = user();
    render(<RingShowcaseClient catalog={SEED_CATALOG} params={QUIZ} />);
    await u.click(within(screen.getByRole("radiogroup", { name: "พลอยที่คุณเลือกได้" })).getAllByRole("radio")[1]); // แบบ 2
    await u.click(modeRadio("เลือกพลอยเอง"));
    const seeded = lineMessage();
    expect(seeded).toContain("พลอย: เลือกพลอยเอง");
    expect(seeded).not.toMatch(/ชุด \d/);
    await u.click(gemRow("พลอยหลัก (เม็ดบน)").getByRole("radio", { name: "บลูโทพาส" }));
    await u.click(modeRadio("แบบแนะนำ"));
    expect(within(screen.getByRole("radiogroup", { name: "พลอยที่คุณเลือกได้" })).getAllByRole("radio")[1]).toHaveAttribute("aria-checked", "true");
    expect(lineMessage()).toContain("พลอย: ชุด 2");
    await u.click(modeRadio("เลือกพลอยเอง"));
    expect(gemRow("พลอยหลัก (เม็ดบน)").getByRole("radio", { name: "บลูโทพาส" })).toHaveAttribute("aria-checked", "true");
  });
  it("เข้าตรง: ว่างทั้งคู่ + คำแนะนำ · แตะเม็ดแรก = ตั้งทั้งสอง (บน=ล่างได้) · แล้วเปลี่ยนล่างได้ · สรุปและ LINE ตรงกัน 'CZ ขาว (ยังไม่ได้เลือกพลอยสี)' ตอนว่าง", async () => {
    const u = user();
    render(<RingShowcaseClient catalog={SEED_CATALOG} params={EMPTY_SHOWCASE_PARAMS} />);
    await u.click(modeRadio("เลือกพลอยเอง"));
    expect(screen.getByText("แตะพลอยหลักก่อน ระบบใส่ชนิดเดียวกันให้พลอยเสริม แล้วเปลี่ยนได้")).toBeInTheDocument();
    expect(screen.getAllByText("CZ ขาว (ยังไม่ได้เลือกพลอยสี)")).toHaveLength(3); // แถวพลอย + หลัก + เสริม ในการ์ดสรุป
    expect(lineMessage()).toContain("พลอยหลัก (เม็ดบน): CZ ขาว (ยังไม่ได้เลือกพลอยสี) · พลอยเสริม (เม็ดล่าง): CZ ขาว (ยังไม่ได้เลือกพลอยสี)"); // จอ = LINE
    await u.click(gemRow("พลอยหลัก (เม็ดบน)").getByRole("radio", { name: "โกเมน" }));
    expect(gemRow("พลอยเสริม (เม็ดล่าง)").getByRole("radio", { name: "โกเมน" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("โกเมน ทุกเม็ด")).toBeInTheDocument();
    await u.click(gemRow("พลอยเสริม (เม็ดล่าง)").getByRole("radio", { name: "ซิทริน" }));
    expect(screen.getByText("Power + Abundance")).toBeInTheDocument();
    expect(window.location.search).toBe("?c=garnet.citrine&d=own&r=bypass2");
  });
  it("Y4: ทั้ง 25 แบบ — ข้อความคู่โผล่เฉพาะคู่ใน GEM_QUIZ_PAIRS · คู่อื่นแสดงรายเม็ดจาก config + หมายเหตุ", async () => {
    const u = user();
    const { container } = render(<RingShowcaseClient catalog={SEED_CATALOG} params={EMPTY_SHOWCASE_PARAMS} />);
    await u.click(modeRadio("เลือกพลอยเอง"));
    let withPair = 0;
    for (const a of GEM_QUIZ_STONES)
      for (const b of GEM_QUIZ_STONES) {
        await u.click(gemRow("พลอยหลัก (เม็ดบน)").getByRole("radio", { name: a.labelTh }));
        await u.click(gemRow("พลอยเสริม (เม็ดล่าง)").getByRole("radio", { name: b.labelTh }));
        const text = container.textContent ?? "";
        const exact = GEM_QUIZ_PAIRS.find((p) => p.gems.includes(a.code) && p.gems.includes(b.code) && a.code !== b.code);
        const shown = GEM_QUIZ_PAIRS.filter((p) => text.includes(p.title));
        if (exact) {
          withPair++;
          expect(shown).toEqual([exact]);
          expect(text).not.toContain("คู่นี้ยังไม่มีคำอธิบายเฉพาะคู่");
        } else {
          expect(shown).toEqual([]); // ห้ามมีข้อความคู่ใดๆ
          if (a.code === b.code) expect(text).toContain(`${a.labelTh} ทุกเม็ด`);
          else {
            expect(text).toContain(a.keywords);
            expect(text).toContain(b.keywords);
            expect(text).toContain("คู่นี้ยังไม่มีคำอธิบายเฉพาะคู่ แสดงคำอธิบายรายเม็ดแทน");
          }
        }
        // Y3: ราคาเดียว (ของแบบเริ่มต้น) ทุกคู่
        expect([...lineMessage().matchAll(/(\d[\d,]*)\s*บาท/g)].map((m) => m[1])).toEqual([String(catalogPriceThb(SEED_CATALOG, "bypass2")!)]);
        expect(text).not.toContain("เพชร");
        expect(text).not.toMatch(/undefined|NaN|\[object/);
      }
    expect(withPair).toBe(10);
  }, 60000);
  it("d=own + c → เริ่มที่เลือกเอง · d=own ไม่มี c → แบบแนะนำ", () => {
    const { unmount } = render(<RingShowcaseClient catalog={SEED_CATALOG} params={{ ...QUIZ, own: { top: "peridot", bottom: "amethyst" }, design: "own" }} />);
    expect(modeRadio("เลือกพลอยเอง")).toHaveAttribute("aria-checked", "true");
    expect(lineMessage()).toContain("พลอยหลัก (เม็ดบน): เพอริดอท · พลอยเสริม (เม็ดล่าง): อเมทิสต์");
    unmount();
    render(<RingShowcaseClient catalog={SEED_CATALOG} params={{ ...QUIZ, design: "own" }} />);
    expect(modeRadio("แบบแนะนำ")).toHaveAttribute("aria-checked", "true");
  });
  it("เปลี่ยนเรื่องระหว่างมี own → กลับแบบแนะนำ · own คงเดิม", async () => {
    const u = user();
    render(<RingShowcaseClient catalog={SEED_CATALOG} params={{ ...QUIZ, own: { top: "peridot", bottom: "amethyst" }, design: "own" }} />);
    await u.click(modeRadio("แบบแนะนำ"));
    await u.click(screen.getByRole("button", { name: "เปลี่ยน" }));
    await u.click(screen.getByRole("radio", { name: "ความมั่นใจ & พลังใจ" }));
    expect(window.location.search).toContain("c=peridot.amethyst");
    expect(window.location.search).toContain("i=confidence");
  });
});

describe("page: key ใหม่ผ่าน page จริง · ราคาเปลี่ยนจาก param ไม่ได้ (Y3)", () => {
  it("?price=1&c=...&d=own ไม่เปลี่ยนราคา · c ผิดรูปถูกทิ้ง", async () => {
    const el = await RingShowcasePage({ searchParams: Promise.resolve({ price: "1", c: "garnet.citrine", d: "own" }) });
    render(el);
    expect(lineMessage()).toContain(`ราคา ${formatPriceThb(SEED_CATALOG, "solitaire")!}`); // ไม่มี r = แบบเริ่มต้น (มติ 1 ธ.ค. 69)
    cleanup();
    const bad = await RingShowcasePage({ searchParams: Promise.resolve({ c: "cz_white.garnet", d: "own", t: "x", i: "<b>" }) });
    const { container } = render(bad);
    expect(modeRadio("แบบแนะนำ")).toHaveAttribute("aria-checked", "true");
    expect(container.innerHTML).not.toContain("<b>");
  });
});
