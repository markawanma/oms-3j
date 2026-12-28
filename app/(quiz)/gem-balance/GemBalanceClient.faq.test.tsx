// @vitest-environment jsdom
// "ถามบ่อย": เปิดทีละข้อ · ปุ่มในคำตอบ · ล้างเมื่อเปลี่ยนคน · สิ่งที่ส่ง/ข้อความ LINE · ตรงกับจอรายละเอียด
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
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
  vi.unstubAllGlobals();
});

type U = ReturnType<typeof userEvent.setup>;
const fetchOk = () => {
  const f = vi.fn<(url: string, init: RequestInit) => Promise<{ status: number }>>().mockResolvedValue({ status: 204 });
  vi.stubGlobal("fetch", f);
  return f;
};
const faqBodies = (f: ReturnType<typeof fetchOk>) => f.mock.calls.map((c) => JSON.parse(c[1].body as string)).filter((b) => b.kind === "faq");

async function fillOpenForm(u: U) {
  await u.click(screen.getByRole("radio", { name: "ผู้ชาย" }));
  for (const [label, v] of [["วันที่", "15"], ["เดือน", "6"], ["ปี พ.ศ.", "1990"], ["ชั่วโมง", "9"], ["นาที", "30"], ["จังหวัดที่เกิด", "เชียงใหม่"]])
    await u.selectOptions(screen.getByLabelText(label), v);
  await u.click(screen.getByLabelText(/ฉันยินยอม/));
  await u.click(screen.getByRole("button", { name: "ดูผลของฉัน" }));
}
async function toResult(u: U) {
  await u.click(screen.getByRole("button", { name: "เริ่มแบบเต็ม" }));
  await fillOpenForm(u);
  await screen.findByText("สี่เสาของคุณ");
}

const faq = () => within(screen.getByRole("region", { name: "ถามบ่อย" }));
const cat = (u: U, name: string) => u.click(within(faq().getByRole("group", { name: "หมวดคำถาม" })).getByRole("button", { name }));
const q = (name: string | RegExp) => faq().getByRole("button", { name });
const panelOf = (button: HTMLElement) => document.getElementById(button.getAttribute("aria-controls")!)!;
const openButtons = () => faq().queryAllByRole("button", { expanded: true });

describe("การ์ดถามบ่อย", () => {
  it("เริ่มที่วันดีปิดทุกข้อ · เปิดทีละข้อ · แตะซ้ำปิด · เปลี่ยนหมวดปิดหมด · ไม่เพิ่มประวัติ", async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    expect(within(faq().getByRole("group", { name: "หมวดคำถาม" })).getByRole("button", { name: "วันดี" }).getAttribute("aria-pressed")).toBe("true");
    expect(openButtons()).toHaveLength(0);
    const first = q("ช่วงนี้วันไหนดีสำหรับฉัน"), second = q("วันนี้ควรทำอะไร เลี่ยงอะไร");
    expect(panelOf(first).hidden).toBe(true);
    const at = window.history.state.gb, length = window.history.length;
    await u.click(first);
    expect(panelOf(first).hidden).toBe(false);
    await u.click(second);
    expect(openButtons()).toEqual([second]);
    expect(panelOf(first).hidden).toBe(true);
    await u.click(second);
    expect(openButtons()).toHaveLength(0);
    await u.click(first);
    await cat(u, "พลอย");
    expect(openButtons()).toHaveLength(0);
    await cat(u, "วันดี");
    expect(openButtons()).toHaveLength(0);
    expect([window.history.state.gb, window.history.length]).toEqual([at, length]);
  });

  it("ส่งครั้งเดียวต่อข้อ มีแค่รหัสคำถามกับช่องทาง · ข้อความ LINE มีแค่ชื่อคำถาม", async () => {
    window.history.replaceState(null, "", "/gem-balance?src=live");
    const f = fetchOk();
    const u = userEvent.setup();
    render(<GemBalanceClient token="t" />);
    await toResult(u);
    await cat(u, "พลอย");
    const b = q("ฉันควรใส่พลอยอะไร");
    await u.click(b);
    await u.click(b);
    await u.click(b);
    await waitFor(() => expect(faqBodies(f)).toHaveLength(1));
    const body = faqBodies(f)[0];
    expect(Object.keys(body).sort()).toEqual(["hp", "kind", "question", "src", "token"]);
    expect(body).toMatchObject({ question: "gem_wear", src: "live" });
    const href = within(panelOf(b)).getByRole("link", { name: "ถามต่อใน LINE ›" }).getAttribute("href")!;
    expect(decodeURIComponent(href)).toBe("https://line.me/R/oaMessage/@3jjewelry/?ฉันควรใส่พลอยอะไร (จาก GEM BALANCE)");
  });

  it("ส่งไม่สำเร็จ = คำตอบยังแสดง", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
    const u = userEvent.setup();
    render(<GemBalanceClient token="t" />);
    await toResult(u);
    await u.click(q("ช่วงนี้วันไหนดีสำหรับฉัน"));
    expect(within(panelOf(q("ช่วงนี้วันไหนดีสำหรับฉัน"))).getByRole("button", { name: "เปิดปฏิทินของคุณ" })).toBeTruthy();
  });

  it("ปุ่มไปแท็บย่อย แล้วย้อนกลับมาข้อเดิม", async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    await cat(u, "ตัวตน");
    await u.click(q("ช่วง 10 ปีนี้เป็นยังไง"));
    await u.click(faq().getByRole("button", { name: "ดูวัยจร 10 ปี" }));
    expect(screen.getByRole("tab", { name: "วัยจร" }).getAttribute("aria-selected")).toBe("true");
    await u.click(screen.getByRole("button", { name: "‹ ย้อนกลับ" }));
    expect(screen.getByRole("tab", { name: "ภาพรวม" }).getAttribute("aria-selected")).toBe("true");
    expect(openButtons()).toEqual([q("ช่วง 10 ปีนี้เป็นยังไง")]);
  });

  it("ปุ่มในคำตอบ: ปฏิทิน และดูพลอย", async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    await u.click(q("วันนี้ควรทำอะไร เลี่ยงอะไร"));
    await u.click(faq().getByRole("button", { name: "เปิดปฏิทินวันนี้" }));
    expect(await screen.findByRole("heading", { name: "ปฏิทินของคุณ" })).toBeTruthy();
    await u.click(screen.getByRole("button", { name: "‹ ย้อนกลับ" }));
    await cat(u, "พลอย");
    await u.click(q("สั่งทำยังไง"));
    await u.click(faq().getByRole("button", { name: "เลือกพลอยของคุณ" }));
    expect(screen.getByRole("heading", { name: "อยากเสริมเรื่องอะไร" })).toBeTruthy();
  });

  it("อีกคน → ย้อนกลับยังเปิดข้อเดิม · ส่งผลคนใหม่ / หน้าแรก / ลบข้อมูล = ล้าง", async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    const open = async () => {
      await cat(u, "ความรัก");
      await u.click(q("คนแบบไหนเข้ากับฉัน"));
    };
    const clean = () => {
      expect(openButtons()).toHaveLength(0);
      expect(q("ช่วงนี้วันไหนดีสำหรับฉัน")).toBeTruthy();
    };
    await open();
    await u.click(screen.getByRole("button", { name: "ทำแบบทดสอบของอีกคน" }));
    await u.click(screen.getByRole("button", { name: "‹ ย้อนกลับ" }));
    expect(openButtons()).toHaveLength(1);
    await u.click(screen.getByRole("button", { name: "ทำแบบทดสอบของอีกคน" }));
    await fillOpenForm(u);
    await screen.findByText("สี่เสาของคุณ");
    clean();
    await open();
    await u.click(screen.getByRole("button", { name: "หน้าแรก" }));
    await toResult(u);
    clean();
    await open();
    await u.click(screen.getByRole("button", { name: "ลบข้อมูลของฉัน" }));
    await u.click(screen.getByRole("button", { name: "ยืนยันลบ" }));
    await waitFor(() => expect(window.history.state.gb).toBe(0));
    await toResult(u);
    clean();
  });

  it("ไปหน้าแหวนนิ้วแล้วย้อนกลับ: หมวด/ข้อเดิม และไม่ส่งซ้ำ", async () => {
    const f = fetchOk();
    const u = userEvent.setup();
    const first = render(<GemBalanceClient token="t" />);
    await toResult(u);
    await cat(u, "พลอย");
    await u.click(q("ใส่แหวนนิ้วไหนดี"));
    const link = faq().getByRole("link", { name: "เปิดหน้าใส่แหวนนิ้วไหนดี" });
    expect(link.getAttribute("href")).toBe("/ring-finger");
    link.addEventListener("click", (e) => e.preventDefault()); // jsdom ไม่เปลี่ยนหน้า
    await u.click(link);
    first.unmount();
    render(<GemBalanceClient token="t" />);
    await screen.findByText("สี่เสาของคุณ");
    expect(openButtons()).toEqual([q("ใส่แหวนนิ้วไหนดี")]);
    await u.click(q("ใส่แหวนนิ้วไหนดี"));
    await u.click(q("ใส่แหวนนิ้วไหนดี"));
    expect(faqBodies(f)).toHaveLength(1);
  });
});

describe("คำตอบตรงกับจอรายละเอียด", () => {
  const lines = (question: string) => {
    const b = q(question);
    return Array.from(panelOf(b).querySelectorAll("p")).map((p) => p.textContent!);
  };
  const toSub = async (u: U, name: string | RegExp) => {
    await act(async () => {});
    await u.click(screen.getByRole("tab", { name }));
    await screen.findByRole("tabpanel");
    return () => screen.getByRole("tabpanel").textContent!;
  };

  it("ปีชง (ปลายปี = ปีหน้า) ตรงกับแท็บปี", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 28, 12) });
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    await u.click(q("ปี 2570 ชงไหม ควรทำยังไง"));
    const got = lines("ปี 2570 ชงไหม ควรทำยังไง");
    const page = await toSub(u, "ปี 2570");
    await screen.findByText(/^ตามปาจื้อ \(/);
    for (const line of got) for (const part of line.replace(/^[^:]+: /, "").split(" · ")) expect(page()).toContain(part);
    expect(got).toHaveLength(3);
  });

  it("จุดแข็ง อาชีพ คู่ครอง ตรงกับแท็บตัวตน", async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    const got: string[] = [];
    for (const [name, question] of [["ตัวตน", "จุดแข็งของฉันคืออะไร"], ["งาน-เงิน", "อาชีพแบบไหนเหมาะกับฉัน"], ["ความรัก", "คนแบบไหนเข้ากับฉัน"]]) {
      await cat(u, name);
      await u.click(q(question));
      got.push(...lines(question));
    }
    const page = await toSub(u, "ตัวตน");
    await screen.findByText("งานที่เข้ากับคุณ");
    for (const line of got.filter((l) => !l.includes("ค่อนข้างสมดุล")))
      for (const part of line.replace(/^[^:]+: /, "").split(" · ")) expect(page()).toContain(part);
  });

  it("ช่วง 10 ปีตรงกับการ์ดช่วงปัจจุบันในแท็บวัยจร", async () => {
    const u = userEvent.setup();
    render(<GemBalanceClient />);
    await toResult(u);
    await cat(u, "ตัวตน");
    await u.click(q("ช่วง 10 ปีนี้เป็นยังไง"));
    const [head, role] = lines("ช่วง 10 ปีนี้เป็นยังไง");
    const page = await toSub(u, "วัยจร");
    await screen.findByText(/ช่วงปัจจุบัน/);
    for (const part of head.replace(/^[^:]+: /, "").split(" · ")) expect(page()).toContain(part);
    expect(page()).toContain(role);
  });
});

describe("คนที่สองบนเครื่องเดียวกัน", () => {
  const fillSecond = async (u: U) => {
    await u.click(screen.getByRole("radio", { name: "ผู้หญิง" }));
    for (const [label, v] of [["วันที่", "3"], ["เดือน", "2"], ["ปี พ.ศ.", "1985"], ["ชั่วโมง", "14"], ["นาที", "5"], ["จังหวัดที่เกิด", "เชียงใหม่"]])
      await u.selectOptions(screen.getByLabelText(label), v);
    await u.click(screen.getByLabelText(/ฉันยินยอม/));
    await u.click(screen.getByRole("button", { name: "ดูผลของฉัน" }));
  };
  const select = (label: string) => screen.queryByLabelText(label) as HTMLSelectElement | null;
  const travel = (dir: "back" | "forward") =>
    act(async () => {
      const done = new Promise((r) => window.addEventListener("popstate", r, { once: true }));
      window.history[dir]();
      await done;
    });

  it("A → อีกคน → B → ย้อน/เดินหน้าทุก entry ไม่เห็นวันเกิดหรือเพศของ A", async () => {
    const u = userEvent.setup();
    const view = render(<GemBalanceClient />);
    await toResult(u);
    const bornA = screen.getByText(/^เกิด /).textContent!.replace("เกิด ", "");
    await u.click(screen.getByRole("button", { name: "ทำแบบทดสอบของอีกคน" }));
    await fillSecond(u);
    await screen.findByText("สี่เสาของคุณ");
    const top = window.history.state.gb as number;
    let forms = 0;
    const clean = () => {
      expect(view.container.textContent).not.toContain(bornA);
      if (!select("ปี พ.ศ.")) return;
      forms++;
      expect(select("ปี พ.ศ.")!.value).not.toBe("1990");
      expect(select("วันที่")!.value).not.toBe("15");
      expect((screen.getByRole("radio", { name: "ผู้ชาย" }) as HTMLInputElement).checked).toBe(false);
    };
    for (let i = 0; i < top; i++) {
      await travel("back");
      clean();
    }
    for (let i = 0; i < top; i++) {
      await travel("forward");
      clean();
    }
    expect(forms).toBeGreaterThanOrEqual(3); // กันเทสผ่านเปล่า
  });

  it.each(["อีกคน", "หน้าแรก", "wipe", "ล้างที่กรอก"])("ตัวกันนับซ้ำรีเซ็ตเมื่อเปลี่ยนคน (%s)", async (how) => {
    const f = fetchOk();
    const u = userEvent.setup();
    render(<GemBalanceClient token="t" />);
    await toResult(u);
    await u.click(q("ช่วงนี้วันไหนดีสำหรับฉัน"));
    if (how === "อีกคน") {
      await u.click(screen.getByRole("button", { name: "ทำแบบทดสอบของอีกคน" }));
      await fillSecond(u);
      await screen.findByText("สี่เสาของคุณ");
    } else {
      if (how === "หน้าแรก") await u.click(screen.getByRole("button", { name: "หน้าแรก" }));
      if (how === "wipe") {
        await u.click(screen.getByRole("button", { name: "ลบข้อมูลของฉัน" }));
        await u.click(screen.getByRole("button", { name: "ยืนยันลบ" }));
      }
      if (how === "ล้างที่กรอก") {
        await u.click(screen.getByRole("button", { name: "แก้ข้อมูลเกิด" }));
        await u.click(screen.getByRole("button", { name: "ล้างที่กรอก" }));
        await u.click(screen.getByRole("button", { name: "หน้าแรก" }));
      }
      await waitFor(() => expect(window.history.state.gb).toBe(0));
      await toResult(u);
    }
    await u.click(q("ช่วงนี้วันไหนดีสำหรับฉัน"));
    expect(faqBodies(f)).toHaveLength(2);
  });
});

describe("ปุ่มในคำตอบพาไปถึงส่วนที่พูดถึง", () => {
  it.each([
    ["วันดี", "ช่วงนี้วันไหนดีสำหรับฉัน", "เปิดปฏิทินของคุณ", "days"],
    ["วันดี", "12 เดือนข้างหน้า เดือนไหนดี เดือนไหนต้องระวัง", "ดูรายเดือนในแท็บปี", "month"],
    ["งาน-เงิน", "การเงินช่วง 12 เดือนข้างหน้าเป็นยังไง", "ดูรายเดือนในแท็บปี", "money"],
    ["งาน-เงิน", "อาชีพแบบไหนเหมาะกับฉัน", "ดูงานที่เข้ากับคุณ", "work"],
    ["ความรัก", "คนแบบไหนเข้ากับฉัน", "ดูความรักและคู่", "love"],
    ["พลอย", "ชอบสีอื่นที่ไม่ตรงกับดวง ใส่ได้ไหม", "ลองเลือกสีที่ชอบ", "liked"],
    ["พลอย", "สีมงคลของฉันคือสีอะไร", "ดูสีและเวลามงคล", "colour"],
  ])("%s · %s · %s → %s", async (category, question, button, hue) => {
    const seen: (string | undefined)[] = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: HTMLElement) {
      seen.push(this.dataset.hue);
    };
    try {
      const u = userEvent.setup();
      render(<GemBalanceClient />);
      await toResult(u);
      await cat(u, category);
      await u.click(q(question));
      await u.click(faq().getByRole("button", { name: button }));
      await waitFor(() => expect(seen.at(-1)).toBe(hue));
      const count = seen.length;
      await u.click(screen.getByRole("button", { name: "‹ ย้อนกลับ" }));
      expect(openButtons()).toEqual([q(question)]);
      expect(seen).toHaveLength(count); // ย้อนกลับใช้ตำแหน่งเดิม ไม่เลื่อนไปส่วนอื่น
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });
});
