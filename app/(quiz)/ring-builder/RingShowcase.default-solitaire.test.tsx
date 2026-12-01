// @vitest-environment jsdom
// มติเจ้าของ 1 ธ.ค. 69 (design-ring-showcase-multi.md §15.13): ไม่มี r / r ผิด = เม็ดเดี่ยว 790 · r=bypass2 = ไขว้ 890 · ลิงก์ quiz/D1 เก่าไม่พัง
// ผ่าน RingShowcasePage จริง (readShowcaseParams → client) · เขียน r ทุกแบบ (คำสั่ง TL) → reload/แชร์ไม่เปลี่ยนแบบ
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import type { LastMeasuredSize } from "@/lib/ring-builder/last-size";
import { SHOWCASE_COPY, formatPriceThb } from "@/lib/ring-builder/showcase/config";
import { type ShowcaseDesignId } from "@/lib/ring-builder/showcase/designs";
import { readShowcaseParams } from "@/lib/ring-builder/showcase/quiz-link";
import RingShowcasePage from "./page";
import { RingShowcaseClient } from "./RingShowcaseClient";
import { getCatalogDesign } from "@/lib/ring-builder/showcase/catalog";
import { SEED_CATALOG } from "@/lib/ring-builder/testing/catalog.fixture";

// D2 P2: page.tsx อ่าน catalog จาก DB — เทสต์ UI ใช้ SEED_CATALOG (ค่าเท่า seed 0197) แทนการยิง DB · เคส DB ล่ม/ปิดแบบ อยู่ RingShowcase.d2-catalog.test.tsx
vi.mock("@/lib/ring-builder/showcase/catalog-server", async () => {
  const { SEED_CATALOG } = await import("@/lib/ring-builder/testing/catalog.fixture");
  return { getShowcaseCatalog: async () => SEED_CATALOG };
});

const lastSizeMock = vi.hoisted(() => ({ read: vi.fn<() => LastMeasuredSize | null>(() => null) }));
vi.mock("@/lib/ring-builder/last-size", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/lib/ring-builder/last-size")>();
  return { ...orig, getLastMeasuredSize: () => lastSizeMock.read() };
});

afterEach(cleanup);
beforeEach(() => {
  lastSizeMock.read.mockReset();
  lastSizeMock.read.mockReturnValue(null);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null as never);
  window.history.replaceState(null, "", "/ring-builder");
  Element.prototype.scrollIntoView = vi.fn();
});

const T = "gac.acp.cpb.bgc.pab.gpa";
type SP = Record<string, string | string[] | undefined>;
const lineHref = () => screen.getByRole("link", { name: /ส่งให้แอดมินทาง LINE/ }).getAttribute("href") ?? "";
const lineMessage = () => decodeURIComponent(lineHref().slice(lineHref().indexOf("/?") + 2));
const checkedDesign = () => {
  const group = screen.getByRole("radiogroup", { name: "เลือกแบบแหวน" });
  return Array.from(group.querySelectorAll('[role="radio"]')).filter((el) => el.getAttribute("aria-checked") === "true");
};
const designName = (id: ShowcaseDesignId) => getCatalogDesign(SEED_CATALOG, id).name;
async function openPage(sp: SP) {
  render(await RingShowcasePage({ searchParams: Promise.resolve(sp) }));
}

describe("แบบเริ่มต้น = เม็ดเดี่ยว (มติ 1 ธ.ค. 69)", () => {
  const noR: [string, SP][] = [
    ["ไม่มี r", {}],
    ["r ว่าง", { r: "" }],
    ["r ไม่รู้จัก", { r: "nope" }],
    ["r=__proto__", { r: "__proto__" }],
    ["r=constructor", { r: "constructor" }],
    ["r ตัวพิมพ์ใหญ่", { r: "BYPASS2" }],
    ["r ซ้ำ (array)", { r: ["bypass2", "trinity"] }],
    ["r เป็น HTML", { r: "<b>x</b>" }],
  ];
  it.each(noR)("%s → เม็ดเดี่ยว · ราคา 790 · ไม่ throw", async (_n, sp) => {
    await openPage(sp);
    expect(checkedDesign()).toHaveLength(1);
    expect(checkedDesign()[0].getAttribute("aria-label")).toContain(designName("solitaire"));
    expect(lineMessage()).toContain(`ราคา ${formatPriceThb(SEED_CATALOG, "solitaire")!}`);
    expect(formatPriceThb(SEED_CATALOG, "solitaire")!).toBe("790 บาท");
    expect(window.location.search).toContain("r=solitaire"); // เขียนลง URL ชัดเจนหลังโหลด
    expect(window.location.search).not.toContain("__proto__");
  });
  it("r=bypass2 → ไขว้ 890 เหมือนเดิม · URL คง r=bypass2", async () => {
    await openPage({ r: "bypass2" });
    expect(checkedDesign()[0].getAttribute("aria-label")).toContain(designName("bypass2"));
    expect(lineMessage()).toContain(`ราคา ${formatPriceThb(SEED_CATALOG, "bypass2")!}`);
    expect(formatPriceThb(SEED_CATALOG, "bypass2")!).toBe("890 บาท");
    expect(window.location.search).toBe("?r=bypass2");
  });
  it("เลือกไขว้ในหน้า → URL มี r=bypass2 · parse กลับได้ไขว้ (reload ไม่กลายเป็นเม็ดเดี่ยว)", async () => {
    await openPage({ t: T, i: "love", q: "love" });
    await userEvent.setup().click(screen.getByRole("radio", { name: `${designName("bypass2")} ${formatPriceThb(SEED_CATALOG, "bypass2")!}` }));
    expect(window.location.search).toContain("r=bypass2");
    const back = readShowcaseParams(Object.fromEntries(new URLSearchParams(window.location.search)), SEED_CATALOG);
    expect(back.ring).toBe("bypass2");
    expect(Array.from(new URLSearchParams(window.location.search).keys()).sort()).toEqual(["i", "q", "r", "t"]);
  });
});

describe("ลิงก์เก่า (quiz CTA / D1 / D1.1 ไขว้) เปิดได้ ไม่พัง", () => {
  const old: [string, SP][] = [
    ["CTA quiz (t,i,q)", { t: T, i: "love", q: "love" }],
    ["D1 เดิม (g)", { g: "garnet.citrine.peridot" }],
    ["D1.1 ไขว้ own ไม่มี r (c รหัสเต็ม)", { t: T, i: "calm", q: "love", c: "garnet.citrine", d: "own" }],
    ["ไขว้ own cz ไม่มี r", { c: "cz.amethyst", d: "own" }],
    ["ชุด 2 / 3 ไม่มี r", { t: T, i: "wealth", q: "wealth", d: "3" }],
  ];
  it.each(old)("%s → เม็ดเดี่ยว · ราคา 790 · พลอยถูกต้อง ไม่มี undefined/NaN", async (_n, sp) => {
    await openPage(sp);
    const { container } = { container: document.body };
    expect(container.textContent).not.toMatch(/undefined|NaN|\[object/);
    expect(lineMessage()).toContain("ราคา 790 บาท");
    expect(lineMessage()).not.toContain("890");
    expect(checkedDesign()[0].getAttribute("aria-label")).toContain(designName("solitaire"));
    // c ของไขว้ (รหัสเต็ม 2 ตัว) ไม่ถูกแปลเป็นสีเม็ดเดี่ยว — ไม่กลับลง URL
    expect(window.location.search).not.toMatch(/c=(garnet|cz)\./);
  });
  it("ลิงก์ไขว้เก่า + d=own (ไม่มี r): ตกโหมดแบบแนะนำอย่างปลอดภัย (ไม่เอาสีไขว้มาใส่เม็ดเดี่ยว)", async () => {
    await openPage({ t: T, i: "calm", q: "love", c: "garnet.citrine", d: "own" });
    expect(screen.getByRole("radio", { name: "แบบแนะนำ" })).toHaveAttribute("aria-checked", "true");
  });
});

describe("ปุ่ม R6 /ring-builder เปล่า + ผลวัด (ไซซ์ 50–60 ของเม็ดเดี่ยว)", () => {
  it("ผลวัด 52 → ใช้ได้ (ปุ่ม 'ใช้เบอร์ 52')", async () => {
    lastSizeMock.read.mockReturnValue({ size: 52 } as LastMeasuredSize);
    await openPage({});
    expect(await screen.findByText(SHOWCASE_COPY.lastMeasured(52))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: SHOWCASE_COPY.useLastMeasured(52) })).toBeInTheDocument();
    expect(screen.queryByText(SHOWCASE_COPY.lastMeasuredOutOfRange)).toBeNull();
  });
  it.each([45, 49, 61, 65])("ผลวัด %i (นอก 50–60) → ข้อความนอกช่วงเดิม · ไม่ throw · เลือกไซซ์/ส่ง LINE ได้", async (n) => {
    lastSizeMock.read.mockReturnValue({ size: n } as LastMeasuredSize);
    await openPage({});
    expect(await screen.findByText(SHOWCASE_COPY.lastMeasured(n))).toBeInTheDocument();
    expect(screen.getByText(SHOWCASE_COPY.lastMeasuredOutOfRange)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: SHOWCASE_COPY.useLastMeasured(n) })).toBeNull();
    expect(lineMessage()).toContain("ราคา 790 บาท");
  });
  it("ไซซ์ 50 และ 60 (ขอบ) เลือกได้บนเม็ดเดี่ยว · 49/61 ไม่มีปุ่ม", async () => {
    render(<RingShowcaseClient catalog={SEED_CATALOG} params={readShowcaseParams({}, SEED_CATALOG)} />);
    for (const n of [50, 60]) expect(screen.getByRole("radio", { name: `เบอร์ ${n}` })).toBeInTheDocument();
    for (const n of [49, 61]) expect(screen.queryByRole("radio", { name: `เบอร์ ${n}` })).toBeNull();
  });
});
