// @vitest-environment jsdom
// QA: FAQ answers vs detail screens, goal change, history forward, state leaking between people, privacy, double count
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { FAQ_BY_CAT, FAQ_CATS } from "@/lib/gem-balance/faq";
import { faqQuestion } from "@/lib/gem-balance/faq-ids";
import { STORAGE_KEY } from "@/lib/gem-balance/saved";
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
type Who = { y: number; m: number; d: number; hh: number; mm: number; sex: "male" | "female"; goal: string };
const PEOPLE: Who[] = [
  { y: 1990, m: 6, d: 15, hh: 9, mm: 30, sex: "male", goal: "balance" },
  { y: 1984, m: 11, d: 22, hh: 23, mm: 10, sex: "female", goal: "love" },
  { y: 1996, m: 2, d: 29, hh: 0, mm: 5, sex: "female", goal: "wealth" },
  { y: 2003, m: 8, d: 8, hh: 14, mm: 0, sex: "male", goal: "career" },
];
const NOW = new Date(2026, 11, 28, 12);

async function openSaved(u: U, w: Who = PEOPLE[0], token: string | null = null) {
  const { goal, ...input } = w;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ input: { ...input, pv: "เชียงใหม่" }, goal }));
  const view = render(<GemBalanceClient token={token} />);
  await u.click(await screen.findByRole("button", { name: "ดูผลเดิม" }));
  await screen.findByText("สี่เสาของคุณ");
  return view;
}

const faq = () => within(screen.getByRole("region", { name: "ถามบ่อย" }));
const cat = (u: U, name: string) => u.click(within(faq().getByRole("group", { name: "หมวดคำถาม" })).getByRole("button", { name }));
const q = (name: string) => faq().getByRole("button", { name });
const panel = (name: string) => document.getElementById(q(name).getAttribute("aria-controls")!)!;
const lines = (name: string) => Array.from(panel(name).querySelectorAll("p")).map((p) => p.textContent!).filter((t) => !t.includes("ความมั่นใจต่ำ"));
const openButtons = () => faq().queryAllByRole("button", { expanded: true });
const value = (line: string) => line.replace(/^[^:]+: /, "");
const ask = async (u: U, category: string, question: string) => {
  await cat(u, category);
  await u.click(q(question));
};
const back = (u: U) => u.click(screen.getByRole("button", { name: "‹ ย้อนกลับ" }));
const go = (u: U, category: string, question: string, button: string) =>
  ask(u, category, question).then(() => u.click(within(panel(question)).getByRole("button", { name: button })));
const browser = async (dir: "back" | "forward") => {
  await act(async () => {
    const popped = new Promise((res) => window.addEventListener("popstate", res, { once: true }));
    window.history[dir]();
    await popped;
  });
};

describe.each(PEOPLE)("answers match the detail screens ($y-$m-$d $sex $goal)", (w) => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  });

  it("day_best and day_today match the calendar", async () => {
    const u = userEvent.setup();
    await openSaved(u, w);
    await u.click(q("ช่วงนี้วันไหนดีสำหรับฉัน"));
    const best = lines("ช่วงนี้วันไหนดีสำหรับฉัน");
    await u.click(q("วันนี้ควรทำอะไร เลี่ยงอะไร"));
    const today = lines("วันนี้ควรทำอะไร เลี่ยงอะไร");
    await u.click(within(panel("วันนี้ควรทำอะไร เลี่ยงอะไร")).getByRole("button", { name: "เปิดปฏิทินวันนี้" }));
    await screen.findByRole("heading", { name: "ปฏิทินของคุณ" });
    await screen.findByText("วันเด่นใน 30 วันข้างหน้า");
    expect(screen.getByRole("heading", { name: /ที่ 28 ธันวาคม 2569/ })).toBeTruthy();
    const page = document.body.textContent!;
    for (const line of best) expect(page).toContain(line);
    const [score, badge] = value(today[0]).split(" · ");
    expect(page).toContain(score);
    expect(page).toContain(badge);
    for (const line of today.slice(1)) for (const part of value(line).split(" · ")) expect(page).toContain(part);
  });

  it("day_months, work/love/money outlook match the year tab", async () => {
    const u = userEvent.setup();
    await openSaved(u, w);
    await u.click(q("12 เดือนข้างหน้า เดือนไหนดี เดือนไหนต้องระวัง"));
    const pace = lines("12 เดือนข้างหน้า เดือนไหนดี เดือนไหนต้องระวัง");
    await ask(u, "งาน-เงิน", "การงานช่วง 12 เดือนข้างหน้าเป็นยังไง");
    const work = lines("การงานช่วง 12 เดือนข้างหน้าเป็นยังไง");
    await u.click(q("การเงินช่วง 12 เดือนข้างหน้าเป็นยังไง"));
    const money = lines("การเงินช่วง 12 เดือนข้างหน้าเป็นยังไง").slice(0, -1);
    await ask(u, "ความรัก", "ความรักช่วง 12 เดือนข้างหน้าเป็นยังไง");
    const love = lines("ความรักช่วง 12 เดือนข้างหน้าเป็นยังไง");
    await u.click(screen.getByRole("tab", { name: "ปี 2570" }));
    const section = (title: string) => screen.getByRole("heading", { name: title }).closest("section")!;
    const grid = within(section("12 เดือนข้างหน้า")).getAllByRole("button");
    const seen: Record<string, { pace: string; การงาน: number; ความรัก: number }> = {};
    for (const b of grid) {
      const name = b.querySelector("b")!.textContent!;
      await u.click(b);
      const bar = (label: string) => {
        const li = within(section("12 เดือนข้างหน้า")).getByText(label).closest("li")!;
        return Number(/(\d+)/.exec(li.textContent!.replace(label, ""))![1]);
      };
      seen[name] = { pace: b.querySelectorAll("span")[1].textContent!, การงาน: bar("การงาน"), ความรัก: bar("ความรัก") };
    }
    expect(Object.keys(seen)).toHaveLength(12);
    for (const [got, label] of [[work, "การงาน"], [love, "ความรัก"]] as const)
      for (const line of got) for (const item of value(line).split(" · ")) {
        const [, month, score] = /^(.+) \((\d+)%\)$/.exec(item)!;
        expect(seen[month][label], `${label} ${month}`).toBe(Number(score));
      }
    for (const [head, level] of [["เดือนหนุน", "หนุน"], ["เดือนที่ควรค่อยๆ ไป", "ค่อยๆ ไป"]]) {
      const line = pace.find((l) => l.startsWith(head + ": "));
      if (!line) continue;
      const want = Object.keys(seen).filter((m) => seen[m].pace === level);
      expect(value(line)).toBe(want.length ? want.join(" · ") : "ไม่มีเดือนที่เข้าเกณฑ์นี้ครับ");
    }
    const rows = Array.from(section("จังหวะเรื่องเงิน").querySelectorAll("li")).map((li) => [li.querySelector("span")!.textContent!, li.querySelector("b")!.textContent!]);
    for (const line of money) {
      const head = line.split(": ")[0];
      expect(value(line)).toBe(rows.filter((x) => x[1] === head).map((x) => x[0]).join(" · "));
    }
    expect(money.flatMap((l) => value(l).split(" · "))).toHaveLength(12);
  });

  it("gem_wear and gem_colour match the gem tab", async () => {
    const u = userEvent.setup();
    await openSaved(u, w);
    await ask(u, "พลอย", "ฉันควรใส่พลอยอะไร");
    const wear = lines("ฉันควรใส่พลอยอะไร");
    await u.click(q("สีมงคลของฉันคือสีอะไร"));
    const colour = lines("สีมงคลของฉันคือสีอะไร").filter((l) => !l.includes("ค่อนข้างสมดุล"));
    await u.click(q("ฉันควรใส่พลอยอะไร"));
    await u.click(within(panel("ฉันควรใส่พลอยอะไร")).getByRole("button", { name: "ดูพลอยของคุณ" }));
    await screen.findByText("สีและเวลามงคล");
    const page = document.body.textContent!;
    expect(page).toContain(wear[0]);
    if (wear[1] && !wear[1].startsWith("ดูเหตุผล")) expect(page).toContain(value(wear[1]));
    for (const line of colour) expect(page).toContain(line);
  });
});

describe("goal change", () => {
  it("changing the goal on the gem tab updates the open gem_wear answer after going back", async () => {
    const u = userEvent.setup();
    await openSaved(u);
    await ask(u, "พลอย", "ฉันควรใส่พลอยอะไร");
    for (const goal of ["ความรัก", "การเงิน", "การงาน", "การสื่อสาร", "สติและสมาธิ"]) {
      await u.click(within(panel("ฉันควรใส่พลอยอะไร")).getByRole("button", { name: "ดูพลอยของคุณ" }));
      await u.click(screen.getByRole("radio", { name: goal }));
      const heading = screen.getAllByRole("heading", { level: 2 }).find((h) => h.textContent!.startsWith("เข้ากับดวง"))!.textContent!;
      const page = document.body.textContent!;
      await back(u);
      expect(openButtons()).toEqual([q("ฉันควรใส่พลอยอะไร")]);
      const got = lines("ฉันควรใส่พลอยอะไร");
      expect(got[0]).toBe(heading);
      if (got[1] && !got[1].startsWith("ดูเหตุผล")) expect(page).toContain(value(got[1]));
    }
  });
});

describe("history and state between people", () => {
  it("answer button -> back -> forward -> back keeps the same open question", async () => {
    const u = userEvent.setup();
    await openSaved(u);
    for (const [category, question, button] of [
      ["ตัวตน", "จุดแข็งของฉันคืออะไร", "อ่านตัวตนของคุณ"],
      ["พลอย", "ชอบสีอื่นที่ไม่ตรงกับดวง ใส่ได้ไหม", "ลองเลือกสีที่ชอบ"],
      ["วันดี", "ช่วงนี้วันไหนดีสำหรับฉัน", "เปิดปฏิทินของคุณ"],
    ]) {
      await go(u, category, question, button);
      await browser("back");
      expect(openButtons()).toEqual([q(question)]);
      await browser("forward");
      expect(screen.queryByRole("region", { name: "ถามบ่อย" })).toBeNull();
      await browser("back");
      expect(openButtons()).toEqual([q(question)]);
    }
  });

  it.each(["หน้าแรก", "wipe"])("after %s, browser forward shows nothing from the previous person", async (how) => {
    const u = userEvent.setup();
    await openSaved(u);
    await go(u, "ตัวตน", "จุดแข็งของฉันคืออะไร", "อ่านตัวตนของคุณ");
    await back(u);
    if (how === "wipe") {
      await u.click(screen.getByRole("button", { name: "ลบข้อมูลของฉัน" }));
      await u.click(screen.getByRole("button", { name: "ยืนยันลบ" }));
    } else await u.click(screen.getByRole("button", { name: "หน้าแรก" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "เริ่มแบบเต็ม" })).toBeTruthy());
    await act(async () => new Promise((r) => setTimeout(r, 50)));
    if (window.history.length > (window.history.state?.gb ?? 0) + 1) await browser("forward");
    expect(screen.queryByRole("region", { name: "ถามบ่อย" })).toBeNull();
    expect(document.body.textContent).not.toContain("สี่เสาของคุณ");
  });

  it("edit -> clear form: nothing of the old answers remains; next person starts closed", async () => {
    const u = userEvent.setup();
    await openSaved(u);
    await ask(u, "พลอย", "สีมงคลของฉันคือสีอะไร");
    await u.click(screen.getByRole("button", { name: "แก้ข้อมูลเกิด" }));
    await u.click(screen.getByRole("button", { name: "ล้างที่กรอก" }));
    await back(u);
    expect(screen.queryByRole("region", { name: "ถามบ่อย" })).toBeNull();
    await waitFor(() => expect(screen.getByRole("button", { name: "ดูผลเดิม" })).toBeTruthy());
    await u.click(screen.getByRole("button", { name: "ดูผลเดิม" }));
    await screen.findByText("สี่เสาของคุณ");
    expect(openButtons()).toHaveLength(0);
    expect(q("ช่วงนี้วันไหนดีสำหรับฉัน")).toBeTruthy();
  });

  it("opening /gem-balance fresh (not via history back) after the ring page does not restore the previous person", async () => {
    const u = userEvent.setup();
    const view = await openSaved(u);
    await ask(u, "พลอย", "ใส่แหวนนิ้วไหนดี");
    const link = faq().getByRole("link", { name: "เปิดหน้าใส่แหวนนิ้วไหนดี" });
    link.addEventListener("click", (e) => e.preventDefault());
    await u.click(link);
    view.unmount();
    window.history.replaceState(null, "", "/gem-balance");
    window.localStorage.clear();
    render(<GemBalanceClient />);
    expect(screen.getByRole("button", { name: "เริ่มแบบเต็ม" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "ถามบ่อย" })).toBeNull();
  });
});

describe("privacy and counting", () => {
  it("all 16 questions: body has only token/hp/kind/question/src, LINE text is only the question, each counted once", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    const f = vi.fn<(url: string, init: RequestInit) => Promise<{ status: number }>>().mockResolvedValue({ status: 204 });
    vi.stubGlobal("fetch", f);
    const u = userEvent.setup();
    await openSaved(u, PEOPLE[1], "t");
    for (let round = 0; round < 2; round++)
      for (const [key, label] of FAQ_CATS) {
        await cat(u, label);
        for (const id of FAQ_BY_CAT[key]) {
          const question = faqQuestion(id, 2027);
          if (q(question).getAttribute("aria-expanded") !== "true") await u.click(q(question));
          const href = within(panel(question)).getByRole("link", { name: "ถามต่อใน LINE ›" }).getAttribute("href")!;
          expect(href).toBe(`https://line.me/R/oaMessage/%403jjewelry/?${encodeURIComponent(`${question} (จาก GEM BALANCE)`)}`);
        }
      }
    const bodies = f.mock.calls.map((c) => JSON.parse(c[1].body as string)).filter((b) => b.kind === "faq");
    expect(bodies).toHaveLength(16);
    expect(new Set(bodies.map((b) => b.question)).size).toBe(16);
    for (const b of bodies) {
      expect(Object.keys(b).sort()).toEqual(["hp", "kind", "question", "src", "token"]);
      expect([b.token, b.hp, b.src]).toEqual(["t", "", "direct"]);
    }
  });
});
