// @vitest-environment jsdom
// QA: แถบล่าง 3 แท็บ · ดูพลอยก่อนกรอก · ลบ/ล้างแล้วไม่เหลือข้อมูลคนเก่า · วัยจร · ?q=chong
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as engine from "@/lib/gem-balance/engine";
import { toBirth } from "@/lib/gem-balance/saved";
import { GemBalanceClient } from "./GemBalanceClient";

vi.mock("./_components/load-engine", () => ({ loadEngine: () => import("@/lib/gem-balance/engine") }));

beforeAll(() => {
  window.scrollTo = () => {};
  HTMLCanvasElement.prototype.getContext = () => null;
});
beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/gem-balance");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

type U = ReturnType<typeof userEvent.setup>;
type TabName = "ดูดวง" | "ดูปฏิทิน" | "ดูพลอย";
const navButton = (name: TabName) => within(screen.getByRole("navigation", { name: "เมนูหลัก" })).getByRole("button", { name });
const tab = (u: U, name: TabName) => u.click(navButton(name));
const current = (name: TabName) => navButton(name).getAttribute("aria-current");

async function fillOpenForm(u: U, year = "1990", keep = false) {
  await u.click(screen.getByRole("radio", { name: "ผู้ชาย" }));
  for (const [label, v] of [["วันที่", "15"], ["เดือน", "6"], ["ปี พ.ศ.", year], ["ชั่วโมง", "9"], ["นาที", "30"], ["จังหวัดที่เกิด", "เชียงใหม่"]])
    await u.selectOptions(screen.getByLabelText(label), v);
  await u.click(screen.getByLabelText(/ฉันยินยอม/));
  if (keep) await u.click(screen.getByLabelText(/จำข้อมูลไว้/));
  await u.click(screen.getByRole("button", { name: "ดูผลของฉัน" }));
}
async function toResult(u: U, year = "1990", keep = false) {
  await u.click(screen.getByRole("button", { name: "เริ่มแบบเต็ม" }));
  await fillOpenForm(u, year, keep);
  await screen.findByText("สี่เสาของคุณ");
}
const travel = (dir: "back" | "forward") =>
  act(async () => {
    const done = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
    window.history[dir]();
    await done;
  });

describe("ดูพลอยก่อนมีข้อมูลเกิด", () => {
  it("หน้าชวนกรอก → กรอก → กลับมาแท็บดูพลอย · ส่งสถิติครั้งเดียว แม้สลับครบ 3 แท็บ", async () => {
    const f = vi.fn().mockResolvedValue({ status: 204 });
    vi.stubGlobal("fetch", f);
    const u = userEvent.setup();
    render(<GemBalanceClient token="t" />);
    await tab(u, "ดูพลอย");
    expect(screen.getByRole("heading", { name: "ดูพลอยของคุณ" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: /พลอยทั้ง 6/ })).toBeNull();
    expect(f).not.toHaveBeenCalled();
    await u.click(screen.getByRole("button", { name: "เริ่มแบบเต็ม" }));
    await fillOpenForm(u);
    await screen.findByRole("group", { name: /พลอยทั้ง 6/ });
    expect(current("ดูพลอย")).toBe("page");
    expect(screen.queryByText("สี่เสาของคุณ")).toBeNull();
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1));
    expect(JSON.parse(f.mock.calls[0][1].body).repeat).toBe(false);
    expect(f.mock.calls[0][1].body).not.toMatch(/1990|เชียงใหม่|male/);
    await tab(u, "ดูดวง");
    await tab(u, "ดูปฏิทิน");
    await tab(u, "ดูพลอย");
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe("แท็บล่าง", () => {
  it('"ดูปฏิทิน" ไม่ล้างดวงที่เปิดอยู่ (ไม่ได้ติ๊กจำ) สลับจากดูดวง/ดูพลอย', async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    await tab(u, "ดูปฏิทิน");
    expect(await screen.findByRole("heading", { name: "ปฏิทินของคุณ" })).toBeTruthy();
    await tab(u, "ดูดวง");
    expect(screen.getByText("สี่เสาของคุณ")).toBeTruthy();
    await tab(u, "ดูพลอย");
    expect(screen.getByRole("group", { name: /พลอยทั้ง 6/ })).toBeTruthy();
    await tab(u, "ดูปฏิทิน");
    expect(screen.getByText("คะแนนพลังงานของวัน")).toBeTruthy();
  });
});

describe("privacy: ลบ/ล้างแล้วกด back/forward", () => {
  /** ประวัติ: 0 หน้าแรก · 1 พลอย(ชวนกรอก) · 2 ฟอร์ม · 3 พลอย · 4 ปฏิทิน · 5 ผลดวง */
  async function walk(u: U) {
    const view = render(<GemBalanceClient />);
    await tab(u, "ดูพลอย");
    await u.click(screen.getByRole("button", { name: "เริ่มแบบเต็ม" }));
    await fillOpenForm(u);
    await screen.findByRole("group", { name: /พลอยทั้ง 6/ });
    const born = screen.getByText(/^เกิด /).textContent!.replace("เกิด ", "");
    await tab(u, "ดูปฏิทิน");
    await screen.findByText("คะแนนพลังงานของวัน");
    expect(view.container.textContent).toContain(born); // กันเทสผ่านเปล่า
    await tab(u, "ดูดวง");
    expect(window.history.state.gb).toBe(5);
    return { born, container: view.container };
  }

  async function expectNobody(born: string, container: HTMLElement) {
    const clean = () => {
      expect(container.textContent).not.toContain(born);
      for (const t of ["สี่เสาของคุณ", "คะแนนพลังงานของวัน", "พลอยเสริมของวัน"]) expect(screen.queryByText(t)).toBeNull();
      expect(screen.queryByRole("group", { name: /พลอยทั้ง 6/ })).toBeNull();
    };
    const gemsInvite = () => expect(screen.getByRole("heading", { name: "ดูพลอยของคุณ" })).toBeTruthy();
    const blankForm = () => {
      expect((screen.getByLabelText("วันที่") as HTMLSelectElement).value).toBe("");
      expect((screen.getByRole("radio", { name: "ผู้ชาย" }) as HTMLInputElement).checked).toBe(false);
    };
    const general = () => expect(screen.getByRole("heading", { name: "ปฏิทินปาจื้อ", level: 1 })).toBeTruthy();
    const pages = [gemsInvite, blankForm, gemsInvite, general];
    for (let i = 0; i < pages.length; i++) {
      await travel("forward");
      expect(window.history.state.gb).toBe(i + 1);
      pages[i]();
      clean();
    }
    for (let i = pages.length - 2; i >= 0; i--) {
      await travel("back");
      pages[i]();
      clean();
    }
    for (let i = 1; i < pages.length; i++) await travel("forward");
    await travel("forward"); // entry ผลดวงเดิม → ต้องเด้งกลับหน้าแรก
    await waitFor(() => expect(window.history.state.gb).toBe(0));
    expect(screen.getByRole("button", { name: "เปิดปฏิทิน" })).toBeTruthy();
    clean();
  }

  it("ลบข้อมูล: พลอย/ปฏิทิน/ฟอร์มไม่มีของคนเก่า", async () => {
    const u = userEvent.setup();
    const { born, container } = await walk(u);
    await u.click(screen.getByRole("button", { name: "ลบข้อมูลของฉัน" }));
    await u.click(screen.getByRole("button", { name: "ยืนยันลบ" }));
    await waitFor(() => expect(window.history.state.gb).toBe(0));
    await expectNobody(born, container);
  });

  it("ล้างที่กรอก (ไม่ได้ติ๊กจำ): พลอย/ปฏิทิน/ฟอร์มไม่มีของคนเก่า", async () => {
    const u = userEvent.setup();
    const { born, container } = await walk(u);
    await u.click(screen.getByRole("button", { name: "แก้ข้อมูลเกิด" }));
    await u.click(screen.getByRole("button", { name: "ล้างที่กรอก" }));
    await u.click(screen.getByRole("button", { name: "หน้าแรก" }));
    await waitFor(() => expect(window.history.state.gb).toBe(0));
    await expectNobody(born, container);
  });
});

const goHome = (u: U) => u.click(screen.getByRole("button", { name: "หน้าแรก" }));
const HOME_EXITS = [
  ["แท็บดูพลอย", (u: U) => tab(u, "ดูพลอย"), "gems"],
  ["แท็บดูปฏิทิน", (u: U) => tab(u, "ดูปฏิทิน"), "cal"],
  ["ปุ่มเปิดปฏิทิน", (u: U) => u.click(screen.getByRole("button", { name: "เปิดปฏิทิน" })), "cal"],
] as const;
/** วันเกิดบนจอผลดวง เช่น "15 มิถุนายน พ.ศ. 2533 ..." */
const bornText = () => screen.getByText(/^เกิด /).textContent!.replace("เกิด ", "");
const pressedGem = () => within(screen.getByRole("group", { name: /พลอยทั้ง 6/ })).getAllByRole("button").findIndex((b) => b.getAttribute("aria-pressed") === "true");

describe("ออกจากหน้าแรก = ใช้เฉพาะดวงที่เครื่องจำไว้", () => {
  it.each(HOME_EXITS)("ไม่มีคนที่จำไว้ · %s: ไม่เห็นผล/วันเกิดของคนก่อน", async (_n, exit, where) => {
    const u = userEvent.setup();
    const { container } = render(<GemBalanceClient />);
    await toResult(u);
    const born = bornText();
    await goHome(u);
    await exit(u);
    if (where === "gems") expect(screen.getByRole("heading", { name: "ดูพลอยของคุณ" })).toBeTruthy();
    else expect(await screen.findByRole("heading", { name: "ปฏิทินปาจื้อ", level: 1 })).toBeTruthy();
    expect(container.textContent).not.toContain(born);
    expect(screen.queryByRole("button", { name: "ลบข้อมูลของฉัน" })).toBeNull();
    await tab(u, "ดูดวง");
    expect(screen.getByRole("button", { name: "เปิดปฏิทิน" })).toBeTruthy();
    expect(screen.queryByText("สี่เสาของคุณ")).toBeNull();
  });

  it.each(HOME_EXITS)("มีคนที่จำไว้ · %s: ได้ของคนที่จำ ไม่ใช่คนล่าสุด และไม่ติด sel/แท็บย่อยของเขา", async (_n, exit, where) => {
    const u = userEvent.setup();
    const { container } = render(<GemBalanceClient />);
    await toResult(u, "1990", true);
    const saved = bornText();
    await tab(u, "ดูพลอย");
    const savedDefault = pressedGem();
    await tab(u, "ดูดวง");
    await u.click(screen.getByRole("button", { name: "ทำแบบทดสอบของอีกคน" }));
    await fillOpenForm(u, "1985");
    await screen.findByText("สี่เสาของคุณ");
    const other = bornText();
    expect(other).not.toBe(saved);
    await tab(u, "ดูพลอย");
    const gems = within(screen.getByRole("group", { name: /พลอยทั้ง 6/ })).getAllByRole("button");
    await u.click(gems[(savedDefault + 1) % 6]);
    await tab(u, "ดูดวง");
    await u.click(screen.getByRole("tab", { name: "ตัวตน" }));
    await goHome(u);
    await exit(u);
    if (where === "cal") await screen.findByText("คะแนนพลังงานของวัน");
    expect(container.textContent).toContain(saved);
    expect(container.textContent).not.toContain(other);
    await tab(u, "ดูพลอย");
    expect(pressedGem()).toBe(savedDefault);
    await tab(u, "ดูดวง");
    expect(screen.getByRole("tab", { name: "ภาพรวม" }).getAttribute("aria-selected")).toBe("true");
    expect(container.textContent).toContain(saved);
    expect(container.textContent).not.toContain(other);
  });
});

describe("ลบจากแท็บดูพลอย/ปฏิทิน", () => {
  it.each(["ดูพลอย", "ดูปฏิทิน"] as const)("ลบจากแท็บ%s: ทุกแท็บ + back/forward ไม่เหลือข้อมูล", async (from) => {
    const u = userEvent.setup();
    const { container } = render(<GemBalanceClient />);
    await toResult(u, "1990", true);
    const born = bornText();
    // 0 หน้าแรก · 1 ฟอร์ม · 2 ผลดวง · 3 อีกแท็บ · 4 แท็บที่กดลบ
    await tab(u, from === "ดูพลอย" ? "ดูปฏิทิน" : "ดูพลอย");
    await tab(u, from);
    await screen.findByRole("button", { name: "ลบข้อมูลของฉัน" });
    expect(window.history.state.gb).toBe(4);
    await u.click(screen.getByRole("button", { name: "ลบข้อมูลของฉัน" }));
    await u.click(screen.getByRole("button", { name: "ยืนยันลบ" }));
    await waitFor(() => expect(window.history.state.gb).toBe(0));
    expect(window.localStorage.getItem("gb:v1") ?? "").not.toContain("1990");
    expect(Object.values({ ...window.localStorage }).join()).not.toContain("1990");

    const clean = () => {
      expect(container.textContent).not.toContain(born);
      for (const t of ["มีผลเดิมในเครื่องนี้", "สี่เสาของคุณ", "คะแนนพลังงานของวัน", "พลอยเสริมของวัน"]) expect(screen.queryByText(t)).toBeNull();
      expect(screen.queryByRole("group", { name: /พลอยทั้ง 6/ })).toBeNull();
    };
    clean();
    const goTo = async (i: number) => {
      const delta = i - window.history.state.gb;
      await act(async () => {
        const done = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
        window.history.go(delta);
        await done;
      });
    };
    // ไล่ entry เก่าทั้งหมดก่อนกดแท็บ (กดแท็บ = ตัดประวัติข้างหน้าทิ้ง)
    for (const i of [1, 2, 3, 4, 3, 1, 0]) {
      await goTo(i);
      if (i === 2) await waitFor(() => expect(window.history.state.gb).toBe(0)); // ผลดวงไม่มีคนแล้ว = เด้งกลับหน้าแรก
      clean();
      if (i === 1) expect((screen.getByLabelText("วันที่") as HTMLSelectElement).value).toBe("");
    }
    await tab(u, "ดูพลอย");
    expect(screen.getByRole("heading", { name: "ดูพลอยของคุณ" })).toBeTruthy();
    clean();
    await tab(u, "ดูปฏิทิน");
    expect(await screen.findByRole("heading", { name: "ปฏิทินปาจื้อ", level: 1 })).toBeTruthy();
    clean();
    await tab(u, "ดูดวง");
    expect(screen.getByRole("button", { name: "เปิดปฏิทิน" })).toBeTruthy();
    clean();
  });

  // BUG (it.fails): wipe/forgetView ไม่รีเซ็ต cal → คนถัดไปเปิดปฏิทินมาที่เดือนที่คนก่อนดูค้างไว้
  it("ลบแล้วแท็บดูปฏิทินต้องกลับมาเดือนปัจจุบัน ไม่ใช่เดือนที่คนก่อนเปิด", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 28, 12));
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    await tab(u, "ดูปฏิทิน");
    await u.click(await screen.findByRole("button", { name: "เดือนก่อน" }));
    await u.click(screen.getByRole("button", { name: "เดือนก่อน" }));
    await u.click(screen.getByRole("button", { name: "ลบข้อมูลของฉัน" }));
    await u.click(screen.getByRole("button", { name: "ยืนยันลบ" }));
    await tab(u, "ดูปฏิทิน");
    expect(screen.getByRole("heading", { name: "ธันวาคม 2569" })).toBeTruthy();
  });
});

describe("สลับแท็บไม่ส่งสถิติซ้ำ", () => {
  it.each([false, true])("จำข้อมูล=%s: สลับแท็บ/หน้าแรก/แท็บย่อยหลายรอบ = ส่ง 1 ครั้ง", async (keep) => {
    const f = vi.fn().mockResolvedValue({ status: 204 });
    vi.stubGlobal("fetch", f);
    const u = userEvent.setup();
    render(<GemBalanceClient token="t" />);
    await toResult(u, "1990", keep);
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1));
    for (let i = 0; i < 2; i++) {
      for (const t of ["ดูพลอย", "ดูปฏิทิน", "ดูดวง"] as const) await tab(u, t);
      await u.click(screen.getByRole("tab", { name: "ตัวตน" }));
      await goHome(u);
      await tab(u, "ดูพลอย");
      await tab(u, "ดูปฏิทิน");
      await tab(u, "ดูดวง");
      if (!keep) {
        expect(screen.getByRole("button", { name: "เปิดปฏิทิน" })).toBeTruthy();
        break; // คนที่ไม่จำถูกทิ้งแล้ว ไม่มีอะไรให้สลับต่อ
      }
    }
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe("วัยจร", () => {
  const NOW = new Date(2026, 11, 28, 12);
  const periods = (y: number) => engine.luckPillars(toBirth({ y, m: 6, d: 15, hh: 9, mm: 30, pv: "เชียงใหม่", sex: "male" })).slice(0, 8);
  const range = (p: { from: number; to: number }) => `พ.ศ. ${p.from + 543}–${p.to + 543}`;
  const cards = () => screen.getAllByRole("button", { name: /^พ\.ศ\. / });
  async function toLuck(u: U, year: string) {
    render(<GemBalanceClient />);
    await toResult(u, year);
    await u.click(screen.getByRole("tab", { name: "วัยจร" }));
    await screen.findByRole("button", { name: /^ดูช่วง 10 ปีอื่น/ });
  }
  const freeze = () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  };

  it("ผู้ใหญ่: โชว์ช่วงปัจจุบันใบเดียวก่อน · กดแล้วเห็นครบ · กดซ่อนได้", async () => {
    freeze();
    const u = userEvent.setup();
    const all = periods(1990);
    const now = all.find((p) => p.from <= 2026 && p.to >= 2026)!;
    await toLuck(u, "1990");
    expect(cards()).toHaveLength(1);
    expect(cards()[0].textContent).toContain(range(now));
    expect(cards()[0].textContent).toContain("ช่วงปัจจุบัน");
    await u.click(screen.getByRole("button", { name: `ดูช่วง 10 ปีอื่น (${all.length - 1})` }));
    expect(cards()).toHaveLength(all.length);
    await u.click(screen.getByRole("button", { name: "ซ่อนช่วงอื่น" }));
    expect(cards()).toHaveLength(1);
  });

  it("เด็กที่ยังไม่เข้าช่วงแรก: โชว์ช่วงแรกที่จะมาถึง ไม่ติดป้ายปัจจุบัน/ผ่านมาแล้ว", async () => {
    freeze();
    const u = userEvent.setup();
    const all = periods(2026);
    expect(all[0].from).toBeGreaterThan(2026); // เงื่อนไขของเคส
    await toLuck(u, "2026");
    expect(cards()).toHaveLength(1);
    expect(cards()[0].textContent).toContain(range(all[0]));
    expect(cards()[0].textContent).not.toMatch(/ช่วงปัจจุบัน|ผ่านมาแล้ว/);
  });

  async function otherPeriodMonth(u: U, calendarYear: number) {
    const all = periods(1990);
    const p = all.find((x) => x.from <= calendarYear && x.to >= calendarYear)!;
    await toLuck(u, "1990");
    await u.click(screen.getByRole("button", { name: /^ดูช่วง 10 ปีอื่น/ }));
    await u.click(cards().find((c) => c.textContent!.includes(range(p)))!);
    await u.click(screen.getByRole("button", { name: new RegExp(`^ปี ${calendarYear + 543}`) }));
    await u.click(screen.getByRole("button", { name: new RegExp(`^มี\\.ค\\. ${String(calendarYear + 543).slice(2)}`) }));
    await screen.findByRole("heading", { name: `มีนาคม ${calendarYear + 543}` });
    return { all, p };
  }

  it("กลับจากปฏิทินของช่วงอื่น (ผ่านแท็บล่าง) ยังกางอยู่ที่ช่วง/ปีเดิม", async () => {
    freeze();
    const u = userEvent.setup();
    const { all, p } = await otherPeriodMonth(u, 2001);
    await tab(u, "ดูดวง");
    expect(await screen.findByRole("button", { name: "ซ่อนช่วงอื่น" })).toBeTruthy();
    expect(cards()).toHaveLength(all.length);
    expect(cards().find((c) => c.textContent!.includes(range(p)))!.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("button", { name: /^ปี 2544/ }).getAttribute("aria-expanded")).toBe("true");
  });

  it("เดือนที่เปิดในปฏิทินยังอยู่เมื่อสลับแท็บไปมา", async () => {
    freeze();
    const u = userEvent.setup();
    await otherPeriodMonth(u, 2001);
    await tab(u, "ดูดวง");
    await tab(u, "ดูปฏิทิน");
    expect(screen.getByRole("heading", { name: "มีนาคม 2544" })).toBeTruthy();
  });

  // BUG (it.fails): openTab ใช้ cal.y === 2000 แทน "ยังไม่ตั้งเดือน" → ปี พ.ศ. 2543 ถูกเด้งไปเดือนปัจจุบัน
  it("เดือนในปี พ.ศ. 2543 ต้องยังอยู่เมื่อสลับแท็บไปมา", async () => {
    freeze();
    const u = userEvent.setup();
    await otherPeriodMonth(u, 2000);
    await tab(u, "ดูดวง");
    await tab(u, "ดูปฏิทิน");
    expect(screen.getByRole("heading", { name: "มีนาคม 2543" })).toBeTruthy();
  });

  // BUG (it.fails): state "กางช่วงอื่น" หายตอน remount เหลือแต่ค่าที่อนุมานจาก drill.from
  it('กลับจากปฏิทินแล้วกด "ซ่อนรายปี" รายการช่วงอื่นต้องไม่ยุบหายทั้งหมด', async () => {
    freeze();
    const u = userEvent.setup();
    const { all } = await otherPeriodMonth(u, 2001);
    await tab(u, "ดูดวง");
    await u.click(await screen.findByRole("button", { name: /^พ\.ศ\. .*ซ่อนรายปี/ }));
    expect(cards()).toHaveLength(all.length);
  });
});

describe("?q=chong", () => {
  it("การ์ดปีชงบนภาพรวม → กดแล้วไปแท็บย่อยปี · กรอกจากดูพลอยก็ยังเจอการ์ด", async () => {
    window.history.replaceState(null, "", "/gem-balance?q=chong");
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await tab(u, "ดูพลอย");
    await u.click(screen.getByRole("button", { name: "เริ่มแบบเต็ม" }));
    await fillOpenForm(u);
    await screen.findByRole("group", { name: /พลอยทั้ง 6/ });
    expect(screen.queryByRole("region", { name: "ปีชงของคุณ" })).toBeNull();
    await tab(u, "ดูดวง");
    const card = screen.getByRole("region", { name: "ปีชงของคุณ" });
    await u.click(within(card).getByRole("button", { name: "ดูรายละเอียดและพลอยประจำปี" }));
    expect(screen.getByRole("tab", { name: /^ปี \d{4}/ }).getAttribute("aria-selected")).toBe("true");
    expect(await screen.findByRole("heading", { name: /ชงไหม$/ })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "ปีชงของคุณ" })).toBeNull();
  });
});

describe('"หน้าแรก" แล้วกด forward ของเบราว์เซอร์ (ไม่ได้ติ๊กจำ)', () => {
  async function leave(u: U) {
    render(<GemBalanceClient />);
    await toResult(u);
    const born = bornText();
    await u.click(screen.getByRole("button", { name: "หน้าแรก" }));
    await waitFor(() => expect(window.history.state.gb).toBe(0));
    return born;
  }

  // BUG (it.fails): go("start") ไม่ล้าง forms และประวัติข้างหน้ายังอยู่
  it("forward ครั้งที่ 1 ฟอร์มต้องไม่เติมวันเกิดของคนก่อน", async () => {
    const u = userEvent.setup();
    await leave(u);
    await travel("forward");
    expect((screen.getByLabelText("วันที่") as HTMLSelectElement).value).toBe("");
  });

  // BUG (it.fails): go("start") ไม่ล้าง cur
  it("forward ครั้งที่ 2 ต้องไม่เห็นผลดวง/วันเกิดของคนก่อน", async () => {
    const u = userEvent.setup();
    const born = await leave(u);
    await travel("forward");
    await travel("forward");
    expect(document.body.textContent).not.toContain(born);
  });
});

describe("ตำแหน่งเลื่อนหน้า", () => {
  it("ลบจากแท็บปฏิทินแล้วเปิดใหม่ เริ่มจากบนสุด", async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    await tab(u, "ดูปฏิทิน");
    await screen.findByRole("button", { name: "ลบข้อมูลของฉัน" });
    Object.defineProperty(window, "scrollY", { configurable: true, value: 900 });
    const to = vi.spyOn(window, "scrollTo");
    await u.click(screen.getByRole("button", { name: "ลบข้อมูลของฉัน" }));
    await u.click(screen.getByRole("button", { name: "ยืนยันลบ" }));
    await waitFor(() => expect(window.history.state.gb).toBe(0));
    to.mockClear();
    await tab(u, "ดูปฏิทิน");
    expect(to.mock.calls.at(-1)).toEqual([0, 0]);
    Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
  });

  it("ปุ่มพลอยประจำปีในแท็บปี เลื่อนไปที่ส่วนพลอยประจำปี", async () => {
    const seen: Element[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      seen.push(this);
    };
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    await u.click(screen.getByRole("tab", { name: /^ปี / }));
    await u.click(await screen.findByRole("button", { name: /พลอยเสริมประจำปีของคุณ/ }));
    expect(seen.some((e) => e.hasAttribute("data-year-gem"))).toBe(true);
    delete (Element.prototype as Partial<Element>).scrollIntoView;
  });
});

describe("แท็บย่อย: focus และ tabpanel", () => {
  it("ปุ่มในเนื้อหาย้าย focus ไปหัวเรื่อง · กดที่แท็บเอง focus อยู่ที่แท็บ", async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    await u.click(screen.getByRole("button", { name: /อ่านตัวตนของคุณต่อ/ }));
    await waitFor(() => expect(document.activeElement?.tagName).toBe("H1"));
    const all = screen.getByRole("tab", { name: "ภาพรวม" });
    await u.click(all);
    expect(document.activeElement).toBe(all);
    expect(screen.getByRole("tabpanel").getAttribute("aria-labelledby")).toBe(all.id);
  });
});

describe("ฟอร์มกรอกค้าง", () => {
  it("ย้อนกลับไปหน้าแรกแล้วกด เริ่มแบบเต็ม ใหม่ ต้องได้ฟอร์มว่าง", async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await u.click(screen.getByRole("button", { name: "เริ่มแบบเต็ม" }));
    await u.selectOptions(screen.getByLabelText("วันที่"), "15");
    await u.click(screen.getByRole("button", { name: /ย้อนกลับ/ }));
    await u.click(await screen.findByRole("button", { name: "เริ่มแบบเต็ม" }));
    expect((screen.getByLabelText("วันที่") as HTMLSelectElement).value).toBe("");
  });
});

describe("ปุ่มย้อนกลับกับแท็บย่อย", () => {
  const selected = () => screen.getByRole("tab", { selected: true }).textContent;
  const sub = (u: U, name: RegExp) => u.click(screen.getByRole("tab", { name }));

  it("ย้อนทีละแท็บ ทั้งปุ่มบนจอและปุ่มเบราว์เซอร์ แล้วเดินหน้ากลับได้", async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    await u.click(screen.getByRole("button", { name: /อ่านตัวตนของคุณต่อ/ }));
    await sub(u, /^วัยจร$/);
    await u.click(screen.getByRole("button", { name: /ย้อนกลับ/ }));
    await waitFor(() => expect(selected()).toBe("ตัวตน"));
    await travel("back");
    expect(selected()).toBe("ภาพรวม");
    expect(screen.getByText("สี่เสาของคุณ")).toBeTruthy();
    await travel("forward");
    expect(selected()).toBe("ตัวตน");
  });

  it("กลับจากแท็บล่างแล้วย้อนต่อ ยังไล่แท็บย่อยถูก", async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    await sub(u, /^ตัวตน$/);
    await tab(u, "ดูพลอย");
    await travel("back");
    expect(selected()).toBe("ตัวตน");
    await travel("back");
    expect(selected()).toBe("ภาพรวม");
  });

  it('"หน้าแรก" แล้ว forward ไม่เห็นผลเดิมจากแท็บย่อย', async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    await sub(u, /^ตัวตน$/);
    await goHome(u);
    await waitFor(() => expect(window.history.state.gb).toBe(0));
    for (let i = 0; i < 3; i++) await travel("forward");
    await waitFor(() => expect(window.history.state.gb).toBeLessThanOrEqual(1));
    expect(screen.queryByRole("tab")).toBeNull();
  });
});
