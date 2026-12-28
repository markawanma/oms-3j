// @vitest-environment jsdom
// QA: flow ยาว · ปุ่มแหวน → ring-builder จริง · ส่งครั้งเดียว · วันเกิด/storage/engine edge
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GOALS } from "@/lib/gem-balance/copy";
import { GEMS } from "@/lib/gem-balance/rank";
import { checkInput, STORAGE_KEY } from "@/lib/gem-balance/saved";
import { safeCatalog } from "@/lib/ring-builder/showcase/catalog";
import { findShowcaseSpec } from "@/lib/ring-builder/showcase/designs";
import { slotLabel } from "@/lib/ring-builder/showcase/own-slots";
import { readShowcaseParams, type SlotCode } from "@/lib/ring-builder/showcase/quiz-link";
import { SEED_CATALOG } from "@/lib/ring-builder/testing/catalog.fixture";
import { RingShowcaseClient } from "../ring-builder/RingShowcaseClient";
import { GemBalanceClient } from "./GemBalanceClient";

const load = vi.hoisted(() => ({ fail: 0 }));
vi.mock("./_components/load-engine", () => ({
  loadEngine: () => (load.fail-- > 0 ? Promise.reject(new Error("chunk")) : import("@/lib/gem-balance/engine")),
}));
vi.mock("../ring-builder/_components/RingStage", () => ({
  RingStage: ({ ariaLabel }: { ariaLabel: string }) => <div data-testid="stage">{ariaLabel}</div>,
}));

beforeAll(() => {
  window.scrollTo = () => {};
  HTMLCanvasElement.prototype.getContext = () => null;
});
beforeEach(() => {
  load.fail = 0;
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

type U = ReturnType<typeof userEvent.setup>;
const pick = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: v } });
function fillForm(d = "15", m = "6", y = "1990", hh = "9", mm = "30") {
  fireEvent.click(screen.getByRole("radio", { name: "ผู้ชาย" }));
  pick("วันที่", d);
  pick("เดือน", m);
  pick("ปี พ.ศ.", y);
  pick("ชั่วโมง", hh);
  pick("นาที", mm);
  pick("จังหวัดที่เกิด", "เชียงใหม่");
}
async function submit(u: U, keep = false) {
  await u.click(screen.getByLabelText(/ฉันยินยอม/));
  if (keep) await u.click(screen.getByLabelText(/จำข้อมูลไว้/));
  await u.click(screen.getByRole("button", { name: "ดูผลของฉัน" }));
}
async function toResult(u: U, keep = false) {
  await u.click(screen.getByRole("button", { name: "เริ่มแบบเต็ม" }));
  fillForm();
  await submit(u, keep);
  await screen.findByText("สี่เสาของคุณ");
}
const gemButtons = () => within(screen.getByRole("group", { name: /พลอยทั้ง 6/ })).getAllByRole("button");
const tab = (u: U, name: "ดูดวง" | "ดูปฏิทิน" | "ดูพลอย") => u.click(within(screen.getByRole("navigation", { name: "เมนูหลัก" })).getByRole("button", { name }));
const okFetch = () => vi.fn().mockResolvedValue({ status: 204 });

describe("QA: flow เต็ม", () => {
  it("กรอก → 7 เรื่อง → พลอย 6 → ปฏิทิน → remount → ดูผลเดิม → ลบ → remount · ส่งครั้งเดียว", async () => {
    const f = okFetch();
    vi.stubGlobal("fetch", f);
    const u = userEvent.setup();
    render(<StrictMode><GemBalanceClient token="t" /></StrictMode>);
    await toResult(u, true);
    await tab(u, "ดูพลอย");
    for (const [, t] of GOALS) {
      await u.click(screen.getByRole("radio", { name: t }));
      expect((screen.getByRole("radio", { name: t }) as HTMLInputElement).checked).toBe(true);
      for (const b of gemButtons()) {
        await u.click(b);
        expect(b.getAttribute("aria-pressed")).toBe("true");
        const th = b.querySelector("b")!.textContent!;
        expect(screen.getByRole("link", { name: `เลือกแบบแหวน${th}` })).toBeTruthy();
      }
    }
    await tab(u, "ดูปฏิทิน");
    await screen.findByText("คะแนนพลังงานของวัน");
    await u.click(screen.getByRole("button", { name: "เดือนถัดไป" }));
    await tab(u, "ดูดวง");
    await screen.findByText("สี่เสาของคุณ");
    expect(f).toHaveBeenCalledTimes(1);

    cleanup();
    render(<StrictMode><GemBalanceClient token="t" /></StrictMode>);
    await u.click(await screen.findByRole("button", { name: "ดูผลเดิม" }));
    await screen.findByText("สี่เสาของคุณ");
    await tab(u, "ดูพลอย");
    expect((screen.getByRole("radio", { name: GOALS[GOALS.length - 1][1] }) as HTMLInputElement).checked).toBe(true);
    expect(f).toHaveBeenCalledTimes(1);
    await tab(u, "ดูดวง");
    await u.click(screen.getByRole("button", { name: "ลบข้อมูลของฉัน" }));
    await u.click(screen.getByRole("button", { name: "ยืนยันลบ" }));
    cleanup();
    render(<GemBalanceClient />);
    expect(screen.queryByText("มีผลเดิมในเครื่องนี้")).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(Object.keys(window.localStorage)).toEqual(["gb:sent"]); // ธงกันนับซ้ำ ไม่มีข้อมูลเกิด
  });

  it("ดับเบิลคลิกปุ่มดูผล = ส่งครั้งเดียว · ?src=live · src แปลก = direct", async () => {
    for (const [q, want] of [["?src=live", "live"], ["?src=<x>", "direct"]]) {
      window.localStorage.clear();
      window.history.replaceState(null, "", `/gem-balance${q}`);
      const f = okFetch();
      vi.stubGlobal("fetch", f);
      const u = userEvent.setup();
      render(<StrictMode><GemBalanceClient token="t" /></StrictMode>);
      await u.click(screen.getByRole("button", { name: "เริ่มแบบเต็ม" }));
      fillForm();
      await u.click(screen.getByLabelText(/ฉันยินยอม/));
      await u.dblClick(screen.getByRole("button", { name: "ดูผลของฉัน" }));
      await screen.findByText("สี่เสาของคุณ");
      expect(f).toHaveBeenCalledTimes(1);
      expect(JSON.parse(f.mock.calls[0][1].body).src).toBe(want);
      cleanup();
    }
  });

  it("engine โหลดล้มสองรอบ → ลองใหม่จนได้ → ส่งครั้งเดียว", async () => {
    load.fail = 2;
    const f = okFetch();
    vi.stubGlobal("fetch", f);
    const u = userEvent.setup();
    render(<GemBalanceClient token="t" />);
    await u.click(screen.getByRole("button", { name: "เริ่มแบบเต็ม" }));
    await screen.findByLabelText("วันที่");
    fillForm();
    await submit(u);
    await u.click(await screen.findByRole("button", { name: "ลองใหม่" }));
    const again = screen.queryByRole("button", { name: "ลองใหม่" });
    if (again) await u.click(again);
    await screen.findByText("สี่เสาของคุณ");
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe("QA: วันเกิด / เวลา", () => {
  const base = { y: 2000, m: 2, d: 29, hh: 0, mm: 0, pv: "เชียงใหม่", sex: "male" as const };
  const now = new Date(2026, 11, 23, 12);
  it.each([
    [{}, true],
    [{ y: 2023 }, false],
    [{ y: 1900 }, false],
    [{ y: 2024 }, true],
    [{ m: 4, d: 31 }, false],
    [{ y: 2026, m: 12, d: 23 }, true],
    [{ y: 2026, m: 12, d: 24 }, false],
    [{ y: 1924, m: 12, d: 31 }, false],
    [{ y: 1925, m: 1, d: 1 }, true],
    [{ hh: 23, mm: 59 }, true],
    [{ hh: null }, false],
  ])("%j ผ่าน=%s", (o, ok) => {
    expect(checkInput({ ...base, ...o }, now) === "").toBe(ok);
  });

  it("เลือก 29 ก.พ. แล้วเปลี่ยนเป็นปีไม่อธิกฯ = error ไม่ไปหน้าผล · 00:00 ไม่ถูกมองเป็นไม่ทราบเวลา", async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await u.click(screen.getByRole("button", { name: "เริ่มแบบเต็ม" }));
    fillForm("29", "2", "2000", "0", "0");
    pick("ปี พ.ศ.", "2023");
    await submit(u);
    expect(screen.getByRole("alert").textContent).toMatch(/ไม่มีวันที่นี้/);
    pick("ปี พ.ศ.", "2000");
    await u.click(screen.getByRole("button", { name: "ดูผลของฉัน" }));
    await screen.findByText("สี่เสาของคุณ");
    expect(screen.getByText(/เวลา 00:00 น\./)).toBeTruthy();
    expect(screen.queryByText(/ไม่ทราบเวลาเกิด จึงลอง/)).toBeNull();
  });
});

describe("QA: localStorage", () => {
  it.each([
    "{",
    "null",
    "[]",
    "5",
    JSON.stringify({ input: null, goal: "wealth" }),
    JSON.stringify({ input: { y: 1990 }, goal: "wealth" }),
  ])("ข้อมูลค้างเสีย %s → หน้าแรกปกติ ไม่มีผลเดิม", (raw) => {
    window.localStorage.setItem(STORAGE_KEY, raw);
    render(<GemBalanceClient />);
    expect(screen.queryByText("มีผลเดิมในเครื่องนี้")).toBeNull();
    expect(screen.getByRole("button", { name: "เริ่มแบบเต็ม" })).toBeTruthy();
  });

  it("removeItem throw → กดลบไม่ crash", async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u, true);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    await u.click(screen.getByRole("button", { name: "ลบข้อมูลของฉัน" }));
    await u.click(screen.getByRole("button", { name: "ยืนยันลบ" }));
    expect(screen.getByRole("button", { name: "เริ่มแบบเต็ม" })).toBeTruthy();
  });
});

describe("QA: ปฏิทินข้ามปี", () => {
  it("31 ธ.ค. → เดือนถัดไป = ม.ค. ปีใหม่ → วันนี้ กลับมา", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 31, 23, 59));
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await u.click(screen.getByRole("button", { name: "เปิดปฏิทิน" }));
    await screen.findByRole("heading", { name: "ธันวาคม 2569" });
    await u.click(screen.getByRole("button", { name: "เดือนถัดไป" }));
    expect(screen.getByRole("heading", { name: "มกราคม 2570" })).toBeTruthy();
    await u.click(screen.getByRole("button", { name: "วันนี้" }));
    expect(screen.getByRole("heading", { name: /ที่ 31 ธันวาคม 2569/ })).toBeTruthy();
  });
});

describe("QA: ปุ่มแหวนของพลอยทั้ง 6 → ring-builder จริง", () => {
  it("href จากปุ่มที่ render → หน้าแหวนได้พลอยถูกชนิด และคงอยู่เมื่อสลับแบบ", async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    await tab(u, "ดูพลอย");
    const links: [string, string, string][] = [];
    for (const g of GEMS) {
      await u.click(gemButtons().find((b) => b.querySelector("b")!.textContent === g.th)!);
      links.push([g.id, g.th, screen.getByRole("link", { name: `เลือกแบบแหวน${g.th}` }).getAttribute("href")!]);
    }
    cleanup();

    for (const [id, , href] of links) {
      // ชื่อฝั่งหน้าแหวน
      const th = slotLabel(id as SlotCode);
      const q = Object.fromEntries(new URL(href, "https://x.invalid").searchParams);
      expect(readShowcaseParams(q, safeCatalog()).ownSlots, `safe ${id}`).toEqual([id]);
      const params = readShowcaseParams(q, SEED_CATALOG);
      expect(params.ownSlots, id).toEqual([id]);
      window.history.replaceState(null, "", href);
      render(<RingShowcaseClient catalog={SEED_CATALOG} params={params} />);
      expect(screen.getByRole("radio", { name: th }).getAttribute("aria-checked"), id).toBe("true");
      expect(screen.getByTestId("stage").textContent).toContain(th);
      expect(document.querySelector("dl")!.textContent).toContain(th);
      // สลับทุกแบบแล้วกลับ: ชื่อในสรุปยังเป็นพลอยเดิม ไม่กลายเป็น CZ
      for (const d of [...SEED_CATALOG.designs, SEED_CATALOG.designs.find((x) => x.id === "solitaire")!]) {
        const radio = screen.getAllByRole("radio").find((r) => (r.getAttribute("aria-label") ?? r.textContent ?? "").includes(d.name) || (r as HTMLInputElement).value === d.id);
        expect(radio, `ปุ่มแบบ ${d.id}`).toBeTruthy();
        await u.click(radio!);
        expect(radio!.getAttribute("aria-checked"), d.id).toBe("true");
        const dl = document.querySelector("dl")!.textContent!;
        expect(dl, `${id} @ ${d.id}`).toContain(th);
        // แบบแถว: ทุกเม็ดต้องเป็นพลอยที่เลือก · แบบไขว้มี CZ เล็กอยู่แล้ว เช็คเม็ดบน/ล่างจาก aria ของเวที
        if (findShowcaseSpec(d.id)!.layout.kind === "row") expect(dl, `${id} @ ${d.id}`).not.toContain("CZ");
        else for (const pos of ["(เม็ดบน)", "(เม็ดล่าง)"]) expect(screen.getByTestId("stage").textContent, `${id} @ ${d.id}`).toContain(`${pos} ${th}`);
      }
      cleanup();
    }
  });
});
