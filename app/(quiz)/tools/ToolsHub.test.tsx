// @vitest-environment jsdom
// Hub หน้ารวมเครื่องมือลูกค้า: การ์ดครบ 5 · ลิงก์ถูก · <a> ธรรมดา (ไม่ next/link) · copy ไม่มีคำต้องห้าม/ราคาอื่น · chip ซ่อนเมื่อ storage throw · LINE = LINE_OA_URL
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import type { LastMeasuredSize } from "@/lib/ring-builder/last-size";
import { LINE_OA_URL } from "@/lib/shop/line";
import { HUB_TOOLS, TOOLS_HUB_COPY } from "@/lib/tools-hub/config";
import ToolsHubPage, { metadata } from "./page";

const lastSizeMock = vi.hoisted(() => ({ read: vi.fn<() => LastMeasuredSize | null>(() => null) }));
vi.mock("@/lib/ring-builder/last-size", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/lib/ring-builder/last-size")>();
  return { ...orig, getLastMeasuredSize: () => lastSizeMock.read() };
});

beforeEach(() => {
  lastSizeMock.read.mockReset();
  lastSizeMock.read.mockReturnValue(null);
});
afterEach(cleanup);

const measured = (size: number, inShopRange = true): LastMeasuredSize => ({ size, method: "A", savedAt: 1, inShopRange });

describe("ToolsHub — success (ไม่เคยวัดไซซ์)", () => {
  it("h1 + การ์ด 5 ใบตามลำดับ config · ลิงก์ <a> relative ถูกหน้า", () => {
    render(<ToolsHubPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(TOOLS_HUB_COPY.heading);
    const list = screen.getByRole("list", { name: TOOLS_HUB_COPY.toolsLabel });
    const links = within(list).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/gem-balance", "/ring-size", "/gem-quiz", "/ring-builder", "/oem-estimate"]);
    expect(HUB_TOOLS.map((t) => t.id)).toEqual(["gem-balance", "ring-size", "gem-quiz", "ring-builder", "oem-estimate"]);
    for (const t of HUB_TOOLS) expect(within(list).getByRole("heading", { level: 2, name: new RegExp(t.title) })).toBeInTheDocument();
  });

  it("การ์ดแต่ละใบมีภาพปกของตัวเอง (ไม่อ่านออกเสียง) · copy ดูแหวนไม่มีจำนวนแบบ (เจ้าของเปิด/ปิดแบบได้ — D2)", () => {
    render(<ToolsHubPage />);
    const list = screen.getByRole("list", { name: TOOLS_HUB_COPY.toolsLabel });
    const covers = within(list).getAllByRole("link").map((a) => a.querySelector("svg[data-cover]"));
    expect(covers.map((c) => c?.getAttribute("data-cover"))).toEqual(HUB_TOOLS.map((t) => t.id));
    for (const c of covers) expect(c).toHaveAttribute("aria-hidden", "true");
    expect(HUB_TOOLS.every((t) => !("variant" in t))).toBe(true);
    const rb = HUB_TOOLS.find((t) => t.id === "ring-builder");
    expect(rb?.description).not.toMatch(/\d/);
    expect(rb?.description).toContain("เลือกแบบแหวน");
  });

  it("D2 (design §4.5): hub ไม่มีจำนวนวัน/ราคา/จำนวนแบบของแหวน (lead + ราคาตั้งต่อแบบใน DB · hub ไม่อ่าน DB) · meta ไม่มีตัวเลข", () => {
    render(<ToolsHubPage />);
    const rb = HUB_TOOLS.find((t) => t.id === "ring-builder");
    expect(rb?.meta).not.toMatch(/\d/);
    expect(screen.getByText(rb!.meta)).toBeInTheDocument();
    const card = screen.getByRole("heading", { level: 2, name: new RegExp(rb!.title) }).closest("a") as HTMLElement;
    expect(card.textContent ?? "").not.toMatch(/ภายใน\s*\d+\s*วัน|\d[\d,]*\s*บาท/);
  });

  it("ปุ่ม LINE ระดับรอง ใช้ LINE_OA_URL เดิม · ไม่มีลิงก์ภายนอกอื่น (TikTok/Shopee/โทร/อีเมล)", () => {
    const { container } = render(<ToolsHubPage />);
    expect(screen.getByRole("link", { name: TOOLS_HUB_COPY.contactCta })).toHaveAttribute("href", LINE_OA_URL);
    const hrefs = Array.from(container.querySelectorAll("a")).map((a) => a.getAttribute("href"));
    expect(hrefs.filter((h) => h && !h.startsWith("/"))).toEqual([LINE_OA_URL]);
  });

  it("copy ไม่มีคำต้องห้าม · ไม่มีราคาแหวนบน hub เลย (เหลือแค่ 10 บาทของเหรียญ)", () => {
    const { container } = render(<ToolsHubPage />);
    const text = container.textContent ?? "";
    for (const bad of ["ใช้ฟรี", "ไม่ต้องสมัคร", "เพชร", "TikTok", "Shopee", "ติ๊กต๊อก", "ช้อปปี้", "TODO_OWNER"]) expect(text).not.toContain(bad);
    const prices = text.match(/[0-9][0-9,]*\s*บาท/g) ?? [];
    // "10 บาท" มาจากเหรียญ 10 บาทในคำอธิบายวัดไซซ์ (ประโยคเดิมของ /ring-size) ไม่ใช่ราคา
    expect(prices.map((p) => p.replace(/\s/g, ""))).toEqual(["10บาท"]);
  });

  it("ไม่มี chip เมื่อไม่เคยวัด (ไม่มีข้อความ 'ยังไม่มีผล')", async () => {
    const { container } = render(<ToolsHubPage />);
    await waitFor(() => expect(lastSizeMock.read).toHaveBeenCalled());
    expect(container.textContent).not.toContain("ผลวัดล่าสุด");
    expect(container.textContent).not.toContain("ยังไม่มี");
  });
});

describe("LastSizeChip — empty/error/success", () => {
  it("success: มีผลในช่วงร้าน → 'ผลวัดล่าสุด: เบอร์ N' อยู่ในการ์ดวัดไซซ์", async () => {
    lastSizeMock.read.mockReturnValue(measured(56));
    render(<ToolsHubPage />);
    const chip = await screen.findByText(TOOLS_HUB_COPY.lastMeasured(56));
    expect(chip.closest("a")).toHaveAttribute("href", "/ring-size");
  });
  it("error: storage throw → เงียบ ไม่ crash ไม่มี chip การ์ดยังกดได้", async () => {
    lastSizeMock.read.mockImplementation(() => {
      throw new Error("blocked");
    });
    const { container } = render(<ToolsHubPage />);
    await waitFor(() => expect(lastSizeMock.read).toHaveBeenCalled());
    expect(container.textContent).not.toContain("ผลวัดล่าสุด");
    expect(screen.getAllByRole("link")).toHaveLength(9);
  });
  it("นอกช่วงร้าน → ไม่แสดง chip", async () => {
    lastSizeMock.read.mockReturnValue(measured(40, false));
    const { container } = render(<ToolsHubPage />);
    await waitFor(() => expect(lastSizeMock.read).toHaveBeenCalled());
    expect(container.textContent).not.toContain("ผลวัดล่าสุด");
  });
});

describe("metadata + โครงสร้าง", () => {
  it("override ครบ ไม่หลุด '3J Insight' · เปิด index · ไม่ผูก metadataBase (P2)", () => {
    expect(JSON.stringify(metadata)).not.toContain("3J Insight");
    expect(metadata.title).toBe(TOOLS_HUB_COPY.pageTitle);
    expect(metadata.robots).toEqual({ index: true, follow: true });
    expect(metadata.description).toBeTruthy();
  });
  it("ไฟล์ใต้ tools/ ไม่ใช้ next/link · ไม่มี use server · ไม่มี process.env · ไม่มี style inline", () => {
    const dir = __dirname;
    for (const f of readdirSync(dir).filter((x) => /\.tsx?$/.test(x) && !/\.test\./.test(x))) {
      const src = readFileSync(join(dir, f), "utf8");
      expect(src, f).not.toMatch(/from\s+["']next\/link["']/);
      expect(src, f).not.toMatch(/^\s*["']use server["']/m);
      expect(src, f).not.toMatch(/process\.env/);
      expect(src, f).not.toMatch(/style=\{\{/);
      expect(src, f).not.toMatch(/target="_blank"/);
    }
  });
});
