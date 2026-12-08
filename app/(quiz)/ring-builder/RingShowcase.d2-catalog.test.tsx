// @vitest-environment jsdom
// D2 P2 — หน้า /ring-builder อ่านค่าขายจาก catalog (DB) แทน config ในโค้ด
// H10 แบบที่ปิดไม่อยู่ใน payload/DOM · r แบบที่ปิด → default + แจ้งบรรทัดเดียว · H16 โหมด safe ไม่มีตัวเลขบาท/วันทุกจุดบนจอ · H17 ราคาจอ=การ์ด=สรุป=LINE มาจาก catalog ตัวเดียว
// N3 หน้า render ครบแม้ DB ล่ม · ลำดับ/ไซซ์/default ตาม catalog (เจ้าของตั้งได้)
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { catalogDesigns, catalogPriceThb, safeCatalog, type ShowcaseCatalog } from "@/lib/ring-builder/showcase/catalog";
import { SEED_CATALOG, liveCatalog } from "@/lib/ring-builder/testing/catalog.fixture";
import { SHOWCASE_COPY } from "@/lib/ring-builder/showcase/config";
import RingShowcasePage from "./page";

const holder = vi.hoisted(() => ({ catalog: null as unknown }));
vi.mock("@/lib/ring-builder/showcase/catalog-server", () => ({ getShowcaseCatalog: async () => holder.catalog }));
vi.mock("@/lib/ring-builder/last-size", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/lib/ring-builder/last-size")>();
  return { ...orig, getLastMeasuredSize: () => null };
});

afterEach(cleanup);
beforeEach(() => {
  holder.catalog = SEED_CATALOG;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null as never);
  window.history.replaceState(null, "", "/ring-builder");
  Element.prototype.scrollIntoView = vi.fn();
});

type SP = Record<string, string | string[] | undefined>;
const PRICE_RE = /\d[\d,]*\s*บาท/;
const lineHref = () => screen.getByRole("link", { name: /ส่งให้แอดมินทาง LINE/ }).getAttribute("href") ?? "";
const lineMessage = () => decodeURIComponent(lineHref().slice(lineHref().indexOf("/?") + 2));
const picker = () => screen.getByRole("radiogroup", { name: "เลือกแบบแหวน" });
const radios = () => Array.from(picker().querySelectorAll<HTMLElement>('[role="radio"]'));
const checked = () => radios().filter((r) => r.getAttribute("aria-checked") === "true");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
async function open(sp: SP = {}, catalog: ShowcaseCatalog = SEED_CATALOG) {
  holder.catalog = catalog;
  const el = await RingShowcasePage({ searchParams: Promise.resolve(sp) });
  const view = render(el);
  return { el, ...view };
}
const allAriaLabels = (root: ParentNode) => Array.from(root.querySelectorAll("[aria-label]")).map((e) => e.getAttribute("aria-label") ?? "");

describe("H10 — แบบที่ปิดไม่ถูกส่งไป client และ r ที่ปิดตกไป default", () => {
  // เจ้าของปิด TRINITY + แหวนเตย · default = ไขว้
  const closed = liveCatalog((rows) => rows.filter((r) => r.key !== "trinity" && r.key !== "bar7"), "bypass2");
  const closedNames = ["แหวน TRINITY 3 เม็ด", "TRINITY 3 เม็ด", "แหวนเตย 7 เม็ด", "เตย 7 เม็ด"];

  it("r=แบบที่ปิด → เปิดแบบเริ่มต้น (ไขว้) + แจ้งบรรทัดเดียว · ไม่มีชื่อ/ราคาแบบที่ปิดทั้งใน DOM และใน props ที่ serialize ไป client", async () => {
    const { el, container } = await open({ r: "trinity" }, closed);
    expect(checked()).toHaveLength(1);
    expect(checked()[0].getAttribute("aria-label")).toContain("แหวนไขว้พลอยไข่ 2 เม็ด");
    expect(screen.getAllByText(SHOWCASE_COPY.ringClosedNotice)).toHaveLength(1);
    expect(radios()).toHaveLength(6);
    // payload ที่ server ส่งให้ client (React props ของ element) + HTML ที่ render
    const payload = JSON.stringify((el as { props: unknown }).props);
    const html = container.innerHTML;
    for (const n of closedNames) {
      expect(payload, n).not.toContain(n);
      expect(html, n).not.toContain(n);
      expect(document.body.textContent ?? "", n).not.toContain(n);
    }
    expect(payload).not.toMatch(/"trinity"|"bar7"/);
    expect(window.location.search).toBe("?r=bypass2"); // URL เขียนแบบที่ใช้จริง ไม่ใช่แบบที่ปิด
  });
  it("ลิงก์ r ที่ปิดไม่ทำให้เห็นข้อความ LINE ของแบบนั้น · ข้อความ LINE ใช้ชื่อ/ราคาแบบ default", async () => {
    await open({ r: "bar7" }, closed);
    const msg = lineMessage();
    expect(msg).toContain("แบบแหวน: แหวนไขว้พลอยไข่ 2 เม็ด");
    expect(msg).not.toContain("เตย");
  });
  it("เลือกแบบเองแล้วแจ้งเตือนหายไป · ไม่มี r / r ที่เปิด = ไม่แจ้ง", async () => {
    await open({ r: "trinity" }, closed);
    expect(screen.queryByText(SHOWCASE_COPY.ringClosedNotice)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: new RegExp(esc("แหวนฝังล็อค 4 เม็ด")) }));
    expect(screen.queryByText(SHOWCASE_COPY.ringClosedNotice)).not.toBeInTheDocument();
    cleanup();
    await open({}, closed);
    expect(screen.queryByText(SHOWCASE_COPY.ringClosedNotice)).not.toBeInTheDocument();
    cleanup();
    await open({ r: "small7" }, closed);
    expect(screen.queryByText(SHOWCASE_COPY.ringClosedNotice)).not.toBeInTheDocument();
    expect(checked()[0].getAttribute("aria-label")).toContain("แหวนแถวเล็ก 7 เม็ด");
  });
  it("ไม่มี r → default ที่เจ้าของตั้ง (ไขว้) · URL เขียน r=bypass2 (ลิงก์ที่แชร์หลังจากนี้ไม่เปลี่ยนตาม default)", async () => {
    await open({}, closed);
    expect(checked()[0].getAttribute("aria-label")).toContain("แหวนไขว้พลอยไข่ 2 เม็ด");
    expect(window.location.search).toBe("?r=bypass2");
  });
});

describe("H17 — ราคา/ไซซ์/lead มาจาก catalog ตัวเดียว (เปลี่ยนตาม DB ไม่ใช่ตามโค้ด)", () => {
  const edited = liveCatalog((rows) => rows.map((r, i) => ({ ...r, price_thb: 1234 + i * 11, lead_days: 40 + i, ...(r.key === "bar7" ? { size_min: 52, size_max: 54 } : {}) })));

  it("วนทุกแบบ: หัวหน้า · การ์ด · แถวสรุป · ข้อความ LINE ได้ราคาเดียวกัน = catalogPriceThb · ไม่มี 790/890/21 วัน", async () => {
    await open({}, edited);
    for (const d of catalogDesigns(edited)) {
      await userEvent.click(screen.getByRole("radio", { name: new RegExp(esc(d.name)) }));
      const price = `${catalogPriceThb(edited, d.id)!.toLocaleString("en-US")} บาท`;
      const lead = edited.designs.find((x) => x.id === d.id)!.leadDays!;
      expect(checked()[0].getAttribute("aria-label"), d.id).toBe(`${d.name} ${price}`);
      expect(screen.getByRole("heading", { level: 1 }).parentElement!.textContent, d.id).toContain(`${price} · พรีออเดอร์ ทำภายใน ${lead} วัน`);
      const summary = screen.getByRole("heading", { name: SHOWCASE_COPY.summaryHeading }).parentElement as HTMLElement;
      expect(within(summary).getByText(SHOWCASE_COPY.summaryPrice).nextElementSibling?.textContent, d.id).toContain(price);
      expect(lineMessage(), d.id).toContain(`ราคา ${price} (พรีออเดอร์ ทำภายใน ${lead} วัน)`);
    }
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/\b(790|890)\b|ภายใน 21 วัน/);
    expect(JSON.stringify(allAriaLabels(document.body))).not.toMatch(/\b(790|890)\b/);
  });
  it("ไซซ์ตามช่วงใน catalog (แหวนเตย 52–54)", async () => {
    await open({ r: "bar7" }, edited);
    expect(screen.getByRole("heading", { name: /เลือกไซซ์/ }).textContent).toContain("ช่วง 52–54");
    const sizeGroup = screen.getByRole("radiogroup", { name: /เลือกไซซ์/ });
    expect(Array.from(sizeGroup.querySelectorAll('[role="radio"]')).map((b) => b.textContent)).toEqual(["52", "53", "54"]);
  });
  it("ลำดับการ์ดตาม catalog (เจ้าของจัดลำดับใหม่ได้)", async () => {
    const reordered = liveCatalog((rows) => [...rows].reverse());
    await open({}, reordered);
    expect(radios().map((r) => r.getAttribute("aria-label"))).toEqual(catalogDesigns(reordered).map((d) => `${d.name} ${catalogPriceThb(reordered, d.id)!.toLocaleString("en-US")} บาท`));
    expect(radios()[0].getAttribute("aria-label")).toContain("แหวนแถวเล็ก 7 เม็ด");
  });
});

describe("H16/N3 — โหมด safe (DB ช้า/ล่ม): หน้าใช้ได้ครบ แต่ไม่มีตัวเลขบาท/จำนวนวันเลย", () => {
  it("render ครบ 8 แบบ · default เม็ดเดี่ยว · ไม่มีราคา/วันในข้อความ · aria · ปุ่ม LINE · สรุป", async () => {
    const { container } = await open({}, safeCatalog());
    expect(radios()).toHaveLength(8);
    expect(checked()[0].getAttribute("aria-label")).toBe("Solo · แหวนเม็ดเดี่ยว (1 เม็ด)");
    expect(screen.getByRole("heading", { level: 1 }).parentElement!.textContent).toContain(SHOWCASE_COPY.priceViaLine);
    const text = container.textContent ?? "";
    expect(text).not.toMatch(PRICE_RE);
    expect(text).not.toMatch(/ภายใน\s*\d+\s*วัน/);
    for (const label of allAriaLabels(container)) {
      expect(label).not.toMatch(PRICE_RE);
      expect(label).not.toMatch(/ภายใน\s*\d+\s*วัน/);
    }
    const summary = screen.getByRole("heading", { name: SHOWCASE_COPY.summaryHeading }).parentElement as HTMLElement;
    expect(within(summary).getByText(SHOWCASE_COPY.summaryPrice).nextElementSibling?.textContent).toBe(SHOWCASE_COPY.priceViaLine);
    const msg = lineMessage();
    expect(msg).toContain(SHOWCASE_COPY.linePricePending);
    expect(msg).not.toMatch(PRICE_RE);
    expect(msg).not.toMatch(/ภายใน\s*\d+\s*วัน/);
  });
  it("สลับทุกแบบ: ประกาศ (role=status) · ข้อความ LINE ไม่มีตัวเลขบาท/วัน · ไซซ์ยังเลือกได้", async () => {
    await open({}, safeCatalog());
    for (const r of radios()) {
      await userEvent.click(r);
      expect(lineMessage()).not.toMatch(PRICE_RE);
      expect(lineMessage()).not.toMatch(/ภายใน\s*\d+\s*วัน/);
      for (const s of screen.getAllByRole("status")) expect(s.textContent ?? "").not.toMatch(PRICE_RE);
    }
    await userEvent.click(within(screen.getByRole("radiogroup", { name: /เลือกไซซ์/ })).getAllByRole("radio")[1]);
    expect(lineMessage()).toMatch(/ไซซ์: เบอร์ \d+/);
    expect(lineMessage()).not.toMatch(PRICE_RE);
  });
  it("r ที่ใช้ได้ในโค้ดเปิดแบบนั้น (ไม่รู้ว่าปิดหรือไม่) · r ไม่รู้จัก = default + แจ้งบรรทัดเดียว", async () => {
    await open({ r: "bar7" }, safeCatalog());
    expect(checked()[0].getAttribute("aria-label")).toBe("Scale · แหวนจับเตย 7 เม็ด");
    cleanup();
    await open({ r: "ninja" }, safeCatalog());
    expect(checked()[0].getAttribute("aria-label")).toBe("Solo · แหวนเม็ดเดี่ยว (1 เม็ด)");
    expect(screen.getByText(SHOWCASE_COPY.ringClosedNotice)).toBeInTheDocument();
  });
});
