// @vitest-environment jsdom
import { act, fireEvent, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ringHref } from "@/lib/gem-balance/copy";
import { GEMS } from "@/lib/gem-balance/rank";
import { parseSaved, STORAGE_KEY } from "@/lib/gem-balance/saved";
import { readShowcaseParams, STONE_LETTER } from "@/lib/ring-builder/showcase/quiz-link";
import { safeCatalog } from "@/lib/ring-builder/showcase/catalog";
import { GemBalanceClient } from "./GemBalanceClient";

const load = vi.hoisted(() => ({ fail: 0 }));
vi.mock("./_components/load-engine", () => ({
  loadEngine: () => (load.fail-- > 0 ? Promise.reject(new Error("chunk")) : import("@/lib/gem-balance/engine")),
}));

beforeAll(() => {
  window.scrollTo = () => {};
  HTMLCanvasElement.prototype.getContext = () => null; // jsdom ไม่มี canvas
});
beforeEach(() => {
  load.fail = 0;
  window.localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const PRIVACY = "เพศ วันเกิด เวลา และจังหวัดเกิดใช้คำนวณในเครื่องของคุณ ไม่มีการส่งหรือเก็บข้อมูลที่ระบุตัวตนของคุณ · ร้านเก็บเฉพาะสถิติผลและการกดปุ่มแบบไม่ระบุตัวตน";

async function fill(user: ReturnType<typeof userEvent.setup>, opts: { unknown?: boolean; keep?: boolean; noConsent?: boolean } = {}) {
  await user.click(screen.getByRole("button", { name: "เริ่มแบบเต็ม" }));
  await user.click(screen.getByRole("radio", { name: "ผู้ชาย" }));
  await user.selectOptions(screen.getByLabelText("วันที่"), "15");
  await user.selectOptions(screen.getByLabelText("เดือน"), "6");
  await user.selectOptions(screen.getByLabelText("ปี พ.ศ."), "1990");
  if (opts.unknown) await user.click(screen.getByLabelText("ไม่ทราบเวลาเกิด"));
  else {
    await user.selectOptions(screen.getByLabelText("ชั่วโมง"), "9");
    await user.selectOptions(screen.getByLabelText("นาที"), "30");
  }
  await user.selectOptions(screen.getByLabelText("จังหวัดที่เกิด"), "เชียงใหม่");
  if (!opts.noConsent) await user.click(screen.getByLabelText(/ฉันยินยอม/));
  if (opts.keep) await user.click(screen.getByLabelText(/จำข้อมูลไว้/));
  await user.click(screen.getByRole("button", { name: "ดูผลของฉัน" }));
}

describe("GemBalanceClient", () => {
  it("ฟอร์ม: ข้อความ privacy ตรงตัว · กรอกไม่ครบ/ไม่ยินยอม = error", async () => {
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    expect(screen.getByRole("link", { name: "เริ่มแบบเร็ว" }).getAttribute("href")).toBe("/gem-quiz");
    await user.click(screen.getByRole("button", { name: "เริ่มแบบเต็ม" }));
    expect(screen.getByText(PRIVACY)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "ดูผลของฉัน" }));
    expect(screen.getByRole("alert").textContent).toBe("กรุณาเลือกเพศ");
  });

  it("กรอกครบแต่ไม่ติ๊กยินยอม = ไม่ไปหน้าผล", async () => {
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    await fill(user, { noConsent: true });
    expect(screen.getByRole("alert").textContent).toBe("กรุณากดยินยอมให้ใช้ข้อมูลเพื่อคำนวณผล");
    expect(document.activeElement).toBe(screen.getByLabelText(/ฉันยินยอม/)); // โฟกัสไปที่ช่องที่ผิด
    expect(screen.queryByText("สี่เสาของคุณ")).toBeNull();
  });

  it("ผล: ไม่มีส่วนผู้ตรวจดวง · สลับพลอย/เรื่อง · ลิงก์แหวน · การ์ดล้มแบบมีข้อความ · ไม่จำถ้าไม่ติ๊ก", async () => {
    const user = userEvent.setup();
    const { container } = render(<GemBalanceClient />);
    await fill(user);
    await screen.findByText("สี่เสาของคุณ");
    expect(container.textContent).not.toMatch(/ผู้ตรวจดวง|ตัวทดลอง|ในระบบจริง/);
    const gems = screen.getByRole("group", { name: /พลอยทั้ง 6/ });
    expect(within(gems).getAllByRole("button")).toHaveLength(6);
    await user.click(within(gems).getByRole("button", { name: /โทแพซขาว/ }));
    expect(screen.getByRole("link", { name: "เลือกแบบแหวนโทแพซขาว" }).getAttribute("href")).toBe("/ring-builder?c=w&d=own&r=solitaire");
    await user.click(screen.getByRole("radio", { name: "การเงิน" }));
    expect((screen.getByRole("radio", { name: "การเงิน" }) as HTMLInputElement).checked).toBe(true);
    expect(await screen.findByText("ทำรูปไม่สำเร็จ")).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    // ไม่ได้ติ๊กจำก็ลบได้ — กันคนถัดไปบนเครื่องเดียวกันเห็นผล
    await user.click(screen.getByRole("button", { name: "ลบข้อมูลของฉัน" }));
    await user.click(screen.getByRole("button", { name: "ยืนยันลบ" }));
    expect(screen.getByRole("button", { name: "เริ่มแบบเต็ม" })).toBeTruthy();
    act(() => window.history.forward());
    expect(screen.queryByText("สี่เสาของคุณ")).toBeNull();
  });

  it("จำข้อมูล → สลับเรื่องอัปเดต → ลบได้ · ไม่ทราบเวลา", async () => {
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    await fill(user, { keep: true, unknown: true });
    await screen.findByText(/ไม่ทราบเวลาเกิด จึงลองคำนวณครบ 12 ยาม/);
    await user.click(screen.getByRole("radio", { name: "การงาน" }));
    expect(parseSaved(window.localStorage.getItem(STORAGE_KEY))?.goal).toBe("career");
    await user.click(screen.getByRole("button", { name: "ลบข้อมูลของฉัน" }));
    await user.click(screen.getByRole("button", { name: "ยืนยันลบ" }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.queryByText("มีผลเดิมในเครื่องนี้")).toBeNull();
  });

  it("localStorage ถูกปิด ยังใช้ได้", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    await fill(user, { keep: true });
    expect(await screen.findByText("สี่เสาของคุณ")).toBeTruthy();
  });

  it("โหลดตัวคำนวณล้ม → ลองใหม่ได้", async () => {
    load.fail = 1;
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    await fill(user);
    await user.click(await screen.findByRole("button", { name: "ลองใหม่" }));
    expect(await screen.findByText("สี่เสาของคุณ")).toBeTruthy();
  });

  it("ปฏิทินทั่วไป (ไม่มีดวง) และปฏิทินของฉัน (มีคะแนน)", async () => {
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    await user.click(screen.getByRole("button", { name: "เปิดปฏิทิน" }));
    await screen.findByRole("heading", { name: "ปฏิทินปาจื้อ", level: 1 });
    expect(screen.queryByText("คะแนนพลังงานของวัน")).toBeNull();
    cleanup();
    render(<GemBalanceClient />);
    await fill(user);
    await user.click(await screen.findByRole("button", { name: "ดูปฏิทินของฉัน" }));
    await waitFor(() => expect(screen.getByText("คะแนนพลังงานของวัน")).toBeTruthy());
    expect(screen.getByText("วันชงในเดือนนี้")).toBeTruthy();
  });

  it("ข้อมูลที่จำไว้เสีย/ผิดช่วง = ไม่ใช้", () => {
    const good = { y: 1990, m: 6, d: 15, hh: 9, mm: 30, pv: "เชียงใหม่", sex: "female" };
    expect(parseSaved(JSON.stringify({ input: good, goal: "career" }))).not.toBeNull();
    for (const bad of [null, "x", "{}", JSON.stringify({ input: good, goal: "toString" }),
      ...[{ y: "1990" }, { m: 13 }, { hh: 99 }, { mm: null }, { pv: "<b>" }, { d: 31, m: 2 }].map((o) => JSON.stringify({ input: { ...good, ...o }, goal: "career" }))]) {
      expect(parseSaved(bad), String(bad)).toBeNull();
    }
  });

  it("ลิงก์แหวน: 5 ชนิดใช้อักษรของ ring-builder และ parser ของ solitaire รับ", () => {
    for (const g of GEMS.filter((x) => x.id !== "white_topaz")) {
      const q = Object.fromEntries(new URL(ringHref(g.id), "https://x.invalid").searchParams);
      expect(q.c).toBe(STONE_LETTER[g.id as keyof typeof STONE_LETTER]);
      expect(readShowcaseParams(q, safeCatalog()).ownSlots).toEqual([g.id]);
    }
  });
});

describe("GemBalanceClient — ส่งผลแบบไม่ระบุตัวตน", () => {
  const ok = () => vi.fn<(url: string, init: RequestInit) => Promise<{ status: number }>>().mockResolvedValue({ status: 204 });
  const bodies = (f: ReturnType<typeof ok>) => f.mock.calls.map((c) => JSON.parse(c[1].body as string));
  afterEach(() => vi.unstubAllGlobals());

  it("ปุ่ม LINE: ข้อความมีแค่ชื่อพลอย · กดซ้ำนับครั้งเดียว", async () => {
    const f = ok();
    vi.stubGlobal("fetch", f);
    const user = userEvent.setup();
    render(<GemBalanceClient token="t" />);
    await fill(user);
    await screen.findByText("สี่เสาของคุณ");
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1));
    const link = screen.getByRole("link", { name: /^ทัก LINE สอบถาม/ });
    const href = decodeURIComponent(link.getAttribute("href")!);
    expect(href).toMatch(/^https:\/\/line\.me\/R\/oaMessage\/@3jjewelry\/\?สนใจเครื่องประดับพลอย/);
    expect(href).not.toMatch(/1990|เชียงใหม่|ธาตุ/);
    link.addEventListener("click", (e) => e.preventDefault());
    await user.click(link);
    await user.click(link);
    expect(f).toHaveBeenCalledTimes(2);
    expect(Object.keys(bodies(f)[1]).sort()).toEqual(["gem", "hp", "kind", "src", "status", "target", "token"]);
    expect(bodies(f)[1]).toMatchObject({ kind: "click", target: "line", src: "direct" });
  });

  it("กดดูผล = ส่ง 1 ครั้ง · body มีแค่รหัสหยาบ · สลับเรื่อง/ปฏิทินไม่ส่ง · แก้ข้อมูล = repeat · อีกคน = ไม่ repeat", async () => {
    const f = ok();
    vi.stubGlobal("fetch", f);
    const user = userEvent.setup();
    render(<GemBalanceClient token="t" />);
    await fill(user);
    await screen.findByText("สี่เสาของคุณ");
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1));
    expect(f.mock.calls[0][0]).toBe("/api/gem-balance/submit");
    expect(Object.keys(bodies(f)[0]).sort()).toEqual(["climate", "dm", "engineVersion", "goal", "hp", "level", "repeat", "src", "token"]);
    expect(f.mock.calls[0][1].body).not.toMatch(/1990|เชียงใหม่/);
    expect(bodies(f)[0]).toMatchObject({ goal: "balance", src: "direct", repeat: false });
    expect(window.localStorage.getItem("gb:sent")).toBe("1");

    await user.click(screen.getByRole("radio", { name: "การเงิน" }));
    expect(f).toHaveBeenCalledTimes(1);

    const resubmit = async () => {
      await user.click(screen.getByLabelText(/ฉันยินยอม/));
      await user.click(screen.getByRole("button", { name: "ดูผลของฉัน" }));
    };
    await user.click(screen.getByRole("button", { name: "แก้ข้อมูลเกิด" }));
    await resubmit();
    await waitFor(() => expect(f).toHaveBeenCalledTimes(2));
    expect(bodies(f)[1].repeat).toBe(true);

    await user.click(screen.getByRole("button", { name: "ทำแบบทดสอบของอีกคน" }));
    await user.click(screen.getByRole("button", { name: "หน้าแรก" }));
    await fill(user); // เปิดฟอร์มจากหน้าแรก = นับเป็นทำซ้ำ
    await waitFor(() => expect(f).toHaveBeenCalledTimes(3));
    expect(bodies(f)[2].repeat).toBe(true);

    await user.click(screen.getByRole("button", { name: "ทำแบบทดสอบของอีกคน" }));
    await user.click(screen.getByRole("radio", { name: "ผู้หญิง" }));
    await user.selectOptions(screen.getByLabelText("วันที่"), "1");
    await user.selectOptions(screen.getByLabelText("เดือน"), "2");
    await user.selectOptions(screen.getByLabelText("ปี พ.ศ."), "1985");
    await user.click(screen.getByLabelText("ไม่ทราบเวลาเกิด"));
    await user.selectOptions(screen.getByLabelText("จังหวัดที่เกิด"), "เชียงใหม่");
    await resubmit();
    await waitFor(() => expect(f).toHaveBeenCalledTimes(4));
    expect(bodies(f)[3].repeat).toBe(false);
  });

  it.each([
    ["offline", () => Promise.reject(new Error("offline"))],
    ["throw ทันที", () => { throw new Error("no fetch"); }],
    ["500", () => Promise.resolve({ status: 500 })],
    ["ถูก redirect ได้ 200", () => Promise.resolve({ status: 200, ok: true })],
  ])("ส่งไม่สำเร็จ (%s) ผลยังแสดง และไม่จำว่าส่งแล้ว", async (_name, impl) => {
    const f = vi.fn(impl);
    vi.stubGlobal("fetch", f);
    const user = userEvent.setup();
    render(<GemBalanceClient token="t" />);
    await fill(user);
    expect(await screen.findByText("สี่เสาของคุณ")).toBeTruthy();
    expect(f).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem("gb:sent")).toBeNull();
  });

  it("ไม่มี token ไม่ส่ง · ดูผลเดิมไม่ส่ง", async () => {
    const f = ok();
    vi.stubGlobal("fetch", f);
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    await fill(user, { keep: true });
    await screen.findByText("สี่เสาของคุณ");
    cleanup();
    render(<GemBalanceClient token="t" />);
    await user.click(await screen.findByRole("button", { name: "ดูผลเดิม" }));
    await screen.findByText("สี่เสาของคุณ");
    expect(f).not.toHaveBeenCalled();
  });
});

describe("เพศ (ใช้กับเรื่องความรัก)", () => {
  it("ไม่เลือกเพศ = ดูผลไม่ได้ · เลือกความรักแล้วเพศไม่อยู่ใน body ที่ส่ง", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue({ status: 204 });
    vi.stubGlobal("fetch", fetchMock);
    render(<GemBalanceClient token="t" />);
    await user.click(screen.getByRole("button", { name: "เริ่มแบบเต็ม" }));
    await user.click(screen.getByRole("button", { name: "ดูผลของฉัน" }));
    expect(screen.getByRole("alert").textContent).toBe("กรุณาเลือกเพศ");
    await user.click(screen.getByRole("radio", { name: "ผู้หญิง" }));
    await user.click(screen.getByRole("radio", { name: "ความรัก" }));
    await user.selectOptions(screen.getByLabelText("วันที่"), "15");
    await user.selectOptions(screen.getByLabelText("เดือน"), "6");
    await user.selectOptions(screen.getByLabelText("ปี พ.ศ."), "1990");
    await user.click(screen.getByLabelText("ไม่ทราบเวลาเกิด"));
    await user.selectOptions(screen.getByLabelText("จังหวัดที่เกิด"), "เชียงใหม่");
    await user.click(screen.getByLabelText(/ฉันยินยอม/));
    await user.click(screen.getByRole("button", { name: "ดูผลของฉัน" }));
    await screen.findByText("สี่เสาของคุณ");
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.goal).toBe("love");
    expect(Object.keys(sent).sort()).toEqual(["climate", "dm", "engineVersion", "goal", "hp", "level", "repeat", "src", "token"]);
  });
});

describe("ปฏิทิน + วัยจรรายปี", () => {
  it("เปลี่ยนเรื่องในปฏิทินได้ · วัยจร → ปี → เดือน → ปฏิทิน → กลับมายังเปิดปีเดิม · สีที่ชอบ", async () => {
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    await fill(user);
    await screen.findByText("สี่เสาของคุณ");
    await user.click(screen.getByRole("button", { name: "ดูปฏิทินของฉัน" }));
    const goal = await screen.findByLabelText("เรื่องที่อยากเสริม");
    await user.selectOptions(goal, "wealth");
    expect(screen.getByText(/อยากเสริมการเงิน/)).toBeTruthy();
    // พลอยหลักของวันต้องอยู่เหนือพลอยรายเรื่อง (เคยถูกดันลงล่างจนเหมือนหาย)
    const main = screen.getByText("พลอยเสริมของวัน"), extra = screen.getByRole("heading", { name: "พลอยเสริมแยกรายเรื่อง" });
    expect(main.compareDocumentPosition(extra) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const liked = screen.getByRole("group", { name: "พลอยสีที่ชอบ" });
    await user.click(within(liked).getAllByRole("button")[0]);
    expect(screen.getByRole("status").textContent).toMatch(/ใส่เดี่ยวได้|จับคู่กับ/);

    await user.click(screen.getByRole("button", { name: "ดูดวงเชิงลึก" }));
    const open = (await screen.findAllByRole("button", { name: /ดูรายปี/ }))[2];
    await user.click(open);
    const years = screen.getAllByRole("button", { name: /^ปี \d{4}/ });
    expect(years).toHaveLength(10);
    await user.click(years[0]);
    const year = Number(years[0].textContent!.match(/\d{4}/)![0]);
    const march = screen.getByRole("button", { name: new RegExp(`^มี\\.ค\\. ${String(year).slice(2)}`) });
    await user.click(march);
    expect(await screen.findByRole("heading", { name: `มีนาคม ${year}` })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "กลับไปดูดวงเชิงลึก" }));
    expect(screen.getAllByRole("button", { name: /^ปี \d{4}/ })).toHaveLength(10);
  });
});

describe("ปุ่มย้อนกลับ", () => {
  it("ย้อนทีละจอตามทางที่มา", async () => {
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    expect(screen.queryByRole("button", { name: /ย้อนกลับ/ })).toBeNull();
    await fill(user);
    await screen.findByText("สี่เสาของคุณ");
    await user.click(screen.getByRole("button", { name: "ไปปฏิทิน" }));
    await user.click(await screen.findByRole("button", { name: "ดูดวงเชิงลึก" }));
    await screen.findByRole("heading", { name: "วัยจร 10 ปี" });
    const back = () => user.click(screen.getByRole("button", { name: /ย้อนกลับ/ }));
    await back();
    expect(screen.getByRole("heading", { name: "ปฏิทินของคุณ" })).toBeTruthy();
    await back();
    expect(screen.getByText("สี่เสาของคุณ")).toBeTruthy();
    await back();
    expect(screen.getByRole("heading", { name: "ข้อมูลเกิดของคุณ" })).toBeTruthy();
    await back();
    expect(screen.getByRole("button", { name: "เริ่มแบบเต็ม" })).toBeTruthy();
  });
});

describe("ย้อนกลับ: เคสจาก QA/review", () => {
  const back = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole("button", { name: /ย้อนกลับ/ }));

  it('ปุ่ม "กลับไปผลดวง" แล้วกดย้อนกลับ ไม่เด้งกลับไปจอเดิม', async () => {
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    await fill(user);
    await screen.findByText("สี่เสาของคุณ");
    await user.click(screen.getByRole("button", { name: "ไปดวงเชิงลึก" }));
    await user.click(await screen.findByRole("button", { name: "กลับไปผลดวง" }));
    await back(user);
    expect(screen.getByRole("heading", { name: "ข้อมูลเกิดของคุณ" })).toBeTruthy();
  });

  it('"ทำของอีกคน" แล้วย้อนกลับ ผลเดิมยังอยู่', async () => {
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    await fill(user);
    await screen.findByText("สี่เสาของคุณ");
    await user.click(screen.getByRole("button", { name: "ทำแบบทดสอบของอีกคน" }));
    await back(user);
    expect(screen.getByText("สี่เสาของคุณ")).toBeTruthy();
  });

  it("อีกคน → ย้อนมาฟอร์มแล้วส่งใหม่ = นับเป็นทำซ้ำ", async () => {
    const user = userEvent.setup();
    const f = vi.fn().mockResolvedValue({ status: 204 });
    vi.stubGlobal("fetch", f);
    render(<GemBalanceClient token="t" />);
    await fill(user);
    await screen.findByText("สี่เสาของคุณ");
    await user.click(screen.getByRole("button", { name: "ทำแบบทดสอบของอีกคน" }));
    const again = async () => {
      await user.click(screen.getByLabelText(/ฉันยินยอม/));
      await user.click(screen.getByRole("button", { name: "ดูผลของฉัน" }));
      await screen.findByText("สี่เสาของคุณ");
    };
    await user.click(screen.getByRole("radio", { name: "ผู้หญิง" }));
    for (const [label, v] of [["วันที่", "3"], ["เดือน", "2"], ["ปี พ.ศ.", "1984"], ["จังหวัดที่เกิด", "เชียงใหม่"]]) await user.selectOptions(screen.getByLabelText(label), v);
    await user.click(screen.getByLabelText("ไม่ทราบเวลาเกิด"));
    await again();
    await back(user);
    await again();
    await waitFor(() => expect(f).toHaveBeenCalledTimes(3));
    expect(f.mock.calls.map((c) => JSON.parse(c[1].body as string).repeat)).toEqual([false, false, true]);
    vi.unstubAllGlobals();
  });
});

describe("ปุ่มย้อนกลับของเบราว์เซอร์/มือถือ", () => {
  it("ย้อนทีละจอ แล้วเดินหน้ากลับได้", async () => {
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    await fill(user);
    await screen.findByText("สี่เสาของคุณ");
    await user.click(screen.getByRole("button", { name: "ไปปฏิทิน" }));
    await screen.findByRole("heading", { name: "ปฏิทินของคุณ" });
    act(() => window.history.back());
    await screen.findByText("สี่เสาของคุณ");
    act(() => window.history.back());
    await screen.findByRole("heading", { name: "ข้อมูลเกิดของคุณ" });
    act(() => window.history.back());
    await screen.findByRole("button", { name: "เริ่มแบบเต็ม" });
    act(() => window.history.forward());
    await screen.findByRole("heading", { name: "ข้อมูลเกิดของคุณ" });
  });
});

describe("ไปหน้าแหวนแล้วย้อนกลับ", () => {
  it("กลับมาเห็นผลดวงเดิม · เปิดเข้ามาใหม่เริ่มหน้าแรก", async () => {
    window.history.replaceState(null, "");
    const user = userEvent.setup();
    const first = render(<GemBalanceClient />);
    await fill(user);
    await screen.findByText("สี่เสาของคุณ");
    const link = screen.getByRole("link", { name: /^เลือกแบบแหวน/ });
    link.addEventListener("click", (e) => e.preventDefault()); // jsdom ไม่เปลี่ยนหน้า
    await user.click(link);
    first.unmount();
    const second = render(<GemBalanceClient />);
    expect(await screen.findByText("สี่เสาของคุณ")).toBeTruthy();
    second.unmount();
    window.history.replaceState(null, "");
    render(<GemBalanceClient />);
    expect(screen.getByRole("button", { name: "เริ่มแบบเต็ม" })).toBeTruthy();
  });
});

describe("ประวัติเบราว์เซอร์: เคสจาก QA/security", () => {
  const ring = () => screen.getByRole("link", { name: /^เลือกแบบแหวน/ });

  it('"อีกคน" → ย้อน → เดินหน้า ฟอร์มยังว่าง', async () => {
    window.history.replaceState(null, "");
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    await fill(user);
    await screen.findByText("สี่เสาของคุณ");
    await user.click(screen.getByRole("button", { name: "ทำแบบทดสอบของอีกคน" }));
    act(() => window.history.back());
    await screen.findByText("สี่เสาของคุณ");
    act(() => window.history.forward());
    await screen.findByRole("heading", { name: "ข้อมูลเกิดของคุณ" });
    expect((screen.getByLabelText("วันที่") as HTMLSelectElement).value).toBe("");
  });

  it("ค่าที่กรอกค้างของอีกคน ไม่ไปปนกับฟอร์มของคนแรก (ย้อน/เดินหน้า)", async () => {
    window.history.replaceState(null, "");
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    const day = () => (screen.getByLabelText("วันที่") as HTMLSelectElement).value;
    const sex = (name: string) => (screen.getByRole("radio", { name }) as HTMLInputElement).checked;
    await fill(user);
    await screen.findByText("สี่เสาของคุณ");
    await user.click(screen.getByRole("button", { name: "ทำแบบทดสอบของอีกคน" }));
    await user.selectOptions(screen.getByLabelText("วันที่"), "3"); // คนที่สองกรอกค้าง ยังไม่เลือกเพศ
    act(() => window.history.back());
    await screen.findByText("สี่เสาของคุณ");
    act(() => window.history.back());
    await screen.findByRole("heading", { name: "ข้อมูลเกิดของคุณ" });
    expect(day()).toBe("15");
    expect(sex("ผู้ชาย")).toBe(true);
    act(() => window.history.forward());
    await screen.findByText("สี่เสาของคุณ");
    act(() => window.history.forward());
    await screen.findByRole("heading", { name: "ข้อมูลเกิดของคุณ" });
    expect(day()).not.toBe("15");
    expect(sex("ผู้ชาย")).toBe(false);
  });

  it('"ล้างที่กรอก" ล้างทุกช่อง และออกจากฟอร์มแล้วกลับมาก็ยังว่าง', async () => {
    window.history.replaceState(null, "");
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    const value = (label: string) => (screen.getByLabelText(label) as HTMLSelectElement).value;
    await user.click(screen.getByRole("button", { name: "เริ่มแบบเต็ม" }));
    expect(screen.queryByRole("button", { name: "ล้างที่กรอก" })).toBeNull();
    await user.click(screen.getByRole("radio", { name: "ผู้หญิง" }));
    await user.selectOptions(screen.getByLabelText("วันที่"), "3");
    await user.click(screen.getByLabelText("ไม่ทราบเวลาเกิด"));
    await user.click(screen.getByLabelText(/ฉันยินยอม/));
    await user.click(screen.getByRole("button", { name: "ล้างที่กรอก" }));
    const blank = () => {
      expect(value("วันที่")).toBe("");
      expect((screen.getByRole("radio", { name: "ผู้หญิง" }) as HTMLInputElement).checked).toBe(false);
      expect((screen.getByLabelText("ไม่ทราบเวลาเกิด") as HTMLInputElement).checked).toBe(false);
      expect((screen.getByLabelText(/ฉันยินยอม/) as HTMLInputElement).checked).toBe(false);
    };
    blank();
    await user.click(screen.getByRole("button", { name: "หน้าแรก" }));
    await user.click(await screen.findByRole("button", { name: "เริ่มแบบเต็ม" }));
    blank();
  });

  it('"ล้างที่กรอก" หลังดูผลแล้ว: ย้อน/เดินหน้า ไม่เจอข้อมูลเดิม · ข้อมูลที่จำไว้ไม่ถูกแตะ', async () => {
    window.history.replaceState(null, "");
    const user = userEvent.setup();
    render(<GemBalanceClient />);
    const day = () => (screen.getByLabelText("วันที่") as HTMLSelectElement).value;
    const step = async (dir: "back" | "forward", name: string) => {
      act(() => window.history[dir]());
      await screen.findByRole("heading", { name });
    };
    await fill(user, { keep: true });
    await screen.findByText("สี่เสาของคุณ");
    const stored = window.localStorage.getItem(STORAGE_KEY);
    await user.click(screen.getByRole("button", { name: "แก้ข้อมูลเกิด" }));
    expect(day()).toBe("15");
    await user.click(screen.getByRole("button", { name: "ล้างที่กรอก" }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(stored);
    act(() => window.history.back()); // entry ผลดวงเดิม → ไม่มีข้อมูลแล้ว ถอยไปหน้าแรก
    await screen.findByRole("button", { name: "เริ่มแบบเต็ม" });
    expect(screen.queryByText("สี่เสาของคุณ")).toBeNull();
    await step("forward", "ข้อมูลเกิดของคุณ");
    expect(day()).toBe("");
    expect(screen.queryByText("สี่เสาของคุณ")).toBeNull();
  });

  it("Ctrl-คลิกแหวนไม่พักผลไว้ · ลบข้อมูลแล้วไม่กลับมา", async () => {
    window.history.replaceState(null, "");
    const user = userEvent.setup();
    const first = render(<GemBalanceClient />);
    await fill(user, { keep: true });
    await screen.findByText("สี่เสาของคุณ");
    const gb = window.history.state.gb;
    const stop = (e: Event) => e.preventDefault();
    ring().addEventListener("click", stop);
    fireEvent.click(ring(), { ctrlKey: true });
    fireEvent.click(ring());
    await user.click(screen.getByRole("button", { name: "ลบข้อมูลของฉัน" }));
    await user.click(screen.getByRole("button", { name: "ยืนยันลบ" }));
    first.unmount();
    window.history.replaceState({ gb }, "");
    render(<GemBalanceClient />);
    expect(screen.queryByText("สี่เสาของคุณ")).toBeNull();
  });
});
