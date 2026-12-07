// @vitest-environment jsdom
// แท็บ "หน้าแบบของ 3J" (D2 P3): 4 สถานะ · แก้ → สรุป → บันทึก · เปลี่ยนแรงต้องติ๊ก (รีเซ็ตทุกครั้ง) · ▲▼ · stale_version คงค่าที่พิมพ์ · ไม่แน่ใจผล · ห้ามเรียก DB จริง
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";

afterEach(cleanup);

const A = { getShowcaseAdmin: vi.fn(), saveShowcaseSet: vi.fn() };
vi.mock("@/lib/actions/ring-builder", () => ({
  getShowcaseAdmin: (...a: unknown[]) => A.getShowcaseAdmin(...a),
  saveShowcaseSet: (...a: unknown[]) => A.saveShowcaseSet(...a),
}));

import { ShowcaseTab } from "./ShowcaseTab";
import type { ShowcaseAdminDesign, ShowcaseAdminPayload } from "@/lib/ring-builder/showcase/admin-types";

const D = (key: string, name: string, sort: number, over: Partial<ShowcaseAdminDesign> = {}): ShowcaseAdminDesign => ({
  key, known: ["solitaire", "bypass2", "trinity"].includes(key), name, shortName: name.slice(0, 8), priceThb: 890, priceSince: "2026-12-01T00:00:00.000000Z", sizeMin: 50, sizeMax: 60, leadDays: 21,
  isEnabled: true, isDefault: key === "solitaire", sort, priceHistory: [{ priceThb: 890, effectiveFrom: "2026-12-01T00:00:00.000000Z" }], ...over,
});
type MutPayload = Omit<ShowcaseAdminPayload, "designs" | "audit"> & { designs: ShowcaseAdminDesign[]; audit: ShowcaseAdminPayload["audit"] };
const payload = (version = 5, over: Partial<MutPayload> = {}): MutPayload => ({
  configVersion: version, asOf: "2026-12-02T00:00:00.000000Z",
  designs: [D("solitaire", "เม็ดเดี่ยว (1 เม็ด)", 10, { priceThb: 790 }), D("bypass2", "แหวนไขว้พลอยไข่ 2 เม็ด", 20), D("trinity", "แหวน TRINITY 3 เม็ด", 30)],
  audit: [{ id: 5, action: "save", actorLabel: "owner@example.test", createdAt: "2026-12-01T07:05:00.000000Z", before: { bypass2: { price_thb: 790 } }, after: { bypass2: { price_thb: 890 } } }],
  ...over,
});
const okSave = (p: ShowcaseAdminPayload, extra: { changed?: boolean; revalidated?: boolean } = {}) => ({ ok: true, data: { payload: p, changed: extra.changed ?? true, revalidated: extra.revalidated ?? true } });

const priceInput = (name: string) => within(screen.getByRole("region", { name })).getByLabelText("ราคา (บาท)");
async function typePrice(u: ReturnType<typeof userEvent.setup>, name: string, v: string) {
  const el = priceInput(name);
  await u.clear(el);
  if (v !== "") await u.type(el, v);
  await u.tab();
}
const saveBtn = () => screen.getByRole("button", { name: "บันทึกการเปลี่ยนแปลง" });

beforeEach(() => {
  vi.clearAllMocks();
  A.getShowcaseAdmin.mockResolvedValue({ ok: true, data: payload() });
});

describe("สถานะ", () => {
  it("loading → skeleton aria-busy แล้วเป็นฟอร์ม · ปุ่มบันทึก disabled 'ยังไม่มีอะไรเปลี่ยน'", async () => {
    render(<ShowcaseTab />);
    expect(screen.getByRole("status", { name: "กำลังโหลด" })).toHaveAttribute("aria-busy", "true");
    expect(await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" })).toBeInTheDocument();
    expect(saveBtn()).toBeDisabled();
    expect(screen.getByText("ยังไม่มีอะไรเปลี่ยน")).toBeInTheDocument();
  });
  it("error → ข้อความ + ลองใหม่ · ไม่มีฟอร์ม", async () => {
    A.getShowcaseAdmin.mockResolvedValueOnce({ ok: false, error: "x", code: undefined });
    const u = userEvent.setup();
    render(<ShowcaseTab />);
    expect(await screen.findByRole("alert")).toHaveTextContent("โหลดข้อมูลหน้าแบบไม่สำเร็จ");
    expect(screen.queryByRole("button", { name: "บันทึกการเปลี่ยนแปลง" })).toBeNull();
    await u.click(screen.getByRole("button", { name: "ลองใหม่" }));
    expect(await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" })).toBeInTheDocument();
  });
  it("error ตอนโยน (เครือข่าย) → ข้อความไทย", async () => {
    A.getShowcaseAdmin.mockRejectedValueOnce(new Error("net"));
    render(<ShowcaseTab />);
    expect(await screen.findByRole("alert")).toHaveTextContent("โหลดข้อมูลไม่สำเร็จ");
  });
  it("สิทธิ์ไม่พอ (42501) → ไม่มีปุ่มลองใหม่", async () => {
    A.getShowcaseAdmin.mockResolvedValueOnce({ ok: false, error: "x", code: "rb_actor_forbidden" });
    render(<ShowcaseTab />);
    expect(await screen.findByRole("alert")).toHaveTextContent("สิทธิ์ไม่พอ");
    expect(screen.queryByRole("button", { name: "ลองใหม่" })).toBeNull();
  });
  it("empty (0 แบบ) → แจ้งทีมพัฒนา ไม่มีฟอร์ม", async () => {
    A.getShowcaseAdmin.mockResolvedValueOnce({ ok: true, data: payload(0, { designs: [] }) });
    render(<ShowcaseTab />);
    expect(await screen.findByText("ยังไม่ได้ตั้งค่าหน้าแบบ")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "บันทึกการเปลี่ยนแปลง" })).toBeNull();
  });
  it("success: ลำดับตาม sort · N3 ราคา seed แสดงตรง · ป้ายชื่อชั่วคราวเฉพาะที่ยังเท่า seed · แบบที่โค้ดไม่รู้จักแก้ไม่ได้", async () => {
    A.getShowcaseAdmin.mockResolvedValueOnce({ ok: true, data: payload(5, { designs: [...payload().designs, D("ghost", "แบบผี", 40)] }) });
    render(<ShowcaseTab />);
    await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" });
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["เม็ดเดี่ยว (1 เม็ด)", "แหวนไขว้พลอยไข่ 2 เม็ด", "แหวน TRINITY 3 เม็ด", "แบบผี"]);
    expect(priceInput("เม็ดเดี่ยว (1 เม็ด)")).toHaveValue("790");
    expect(priceInput("แหวนไขว้พลอยไข่ 2 เม็ด")).toHaveValue("890");
    expect(screen.getAllByText(/ชื่อชั่วคราว · ยังไม่ยืนยัน/)).toHaveLength(2); // bypass2 + trinity (เม็ดเดี่ยวเจ้าของตั้งแล้ว · ghost ไม่อยู่ใน seed)
    expect(screen.getByText(/ชื่อยังไม่ยืนยัน 2 แบบ/)).toBeInTheDocument();
    const ghost = screen.getByRole("region", { name: "แบบผี" });
    expect(within(ghost).getByLabelText("ราคา (บาท)")).toBeDisabled();
    expect(within(ghost).getByRole("switch")).toBeDisabled();
    expect(within(ghost).getByText(/ยังไม่มีในเวอร์ชันนี้/)).toBeInTheDocument();
  });
});

describe("แก้ → สรุป → บันทึก", () => {
  it("แก้ราคา: ชิป เก่า→ใหม่ · dialog ราคาก่อน · ส่ง version+items ครบทุกแบบ · สำเร็จ = banner + ฟอร์มรีเซ็ต", async () => {
    const u = userEvent.setup();
    render(<ShowcaseTab />);
    await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" });
    await typePrice(u, "แหวนไขว้พลอยไข่ 2 เม็ด", "950");
    expect(screen.getByText(/แก้แล้ว: ฿890 → ฿950/)).toBeInTheDocument();
    expect(screen.getByText(/แก้ 1 แบบ · ผิด 0 ช่อง/)).toBeInTheDocument();
    await u.click(saveBtn());
    const dlg = await screen.findByRole("dialog");
    expect(within(dlg).getByText("฿890 → ฿950")).toBeInTheDocument();
    expect(within(dlg).queryByRole("checkbox")).toBeNull(); // ไม่แรง = ไม่ต้องติ๊ก
    const next = payload(6);
    next.designs[1] = D("bypass2", "แหวนไขว้พลอยไข่ 2 เม็ด", 20, { priceThb: 950 });
    A.saveShowcaseSet.mockResolvedValue(okSave(next));
    await u.click(within(dlg).getByRole("button", { name: "บันทึกและเผยแพร่ทันที" }));
    await waitFor(() => expect(A.saveShowcaseSet).toHaveBeenCalledTimes(1));
    const arg = A.saveShowcaseSet.mock.calls[0][0];
    expect(arg.expectedVersion).toBe(5);
    expect(arg.confirmBigChange).toBe(false);
    expect(arg.items).toHaveLength(3);
    expect(arg.items.find((i: { key: string }) => i.key === "bypass2").price_thb).toBe(950);
    expect(typeof arg.items[0].price_thb).toBe("number");
    expect(await screen.findByText("บันทึกแล้ว — หน้าลูกค้าอัปเดตแล้ว")).toBeInTheDocument();
    expect(priceInput("แหวนไขว้พลอยไข่ 2 เม็ด")).toHaveValue("950");
    expect(saveBtn()).toBeDisabled();
    const link = screen.getByRole("link", { name: /เปิดหน้าลูกค้า/ });
    expect(link).toHaveAttribute("href", "https://tools.3jthailand.com/ring-builder?r=solitaire");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
  it("revalidate ล้ม → ไม่ขึ้น 'อัปเดตแล้ว' · changed=false → 'ไม่มีอะไรเปลี่ยน ไม่ได้บันทึก' (U9)", async () => {
    const u = userEvent.setup();
    render(<ShowcaseTab />);
    await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" });
    await typePrice(u, "แหวนไขว้พลอยไข่ 2 เม็ด", "900");
    await u.click(saveBtn());
    A.saveShowcaseSet.mockResolvedValueOnce(okSave(payload(6), { revalidated: false }));
    await u.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "บันทึกและเผยแพร่ทันที" }));
    expect(await screen.findByText("บันทึกแล้ว แต่หน้าลูกค้าอาจใช้เวลาถึง 1 นาที")).toBeInTheDocument();
    expect(screen.queryByText("บันทึกแล้ว — หน้าลูกค้าอัปเดตแล้ว")).toBeNull();

    await typePrice(u, "แหวนไขว้พลอยไข่ 2 เม็ด", "910");
    await u.click(saveBtn());
    A.saveShowcaseSet.mockResolvedValueOnce(okSave(payload(6), { changed: false }));
    await u.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "บันทึกและเผยแพร่ทันที" }));
    expect(await screen.findByText("ไม่มีอะไรเปลี่ยน ไม่ได้บันทึก")).toBeInTheDocument();
    expect(screen.queryByText(/อัปเดตแล้ว/)).toBeNull();
  });
  it("U1: ราคาผิด → ข้อความใต้ช่อง · ปุ่มบันทึก disabled พร้อมเหตุผล · ไม่ถึง action", async () => {
    const u = userEvent.setup();
    render(<ShowcaseTab />);
    await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" });
    for (const bad of ["890.5", "1e9", "0", "abc"]) {
      await typePrice(u, "แหวนไขว้พลอยไข่ 2 เม็ด", bad);
      expect(saveBtn()).toBeDisabled();
      expect(within(screen.getByRole("region", { name: "แหวนไขว้พลอยไข่ 2 เม็ด" })).getByRole("alert")).toBeInTheDocument();
      expect(screen.getByText(/ยังบันทึกไม่ได้: แบบ “แหวนไขว้พลอยไข่ 2 เม็ด”/)).toBeInTheDocument();
    }
    expect(priceInput("แหวนไขว้พลอยไข่ 2 เม็ด")).toHaveAttribute("inputmode", "numeric");
    expect(priceInput("แหวนไขว้พลอยไข่ 2 เม็ด")).not.toHaveAttribute("type", "number");
    expect(A.saveShowcaseSet).not.toHaveBeenCalled();
  });
  it("U2: ปิดแบบที่เป็น default → banner + บล็อกบันทึก (ไม่เลือก default ใหม่ให้) · ปิดหมด → ต้องเปิดอย่างน้อย 1 แบบ", async () => {
    const u = userEvent.setup();
    render(<ShowcaseTab />);
    const sol = await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" });
    await u.click(within(sol).getByRole("switch"));
    expect(screen.getAllByText(/แบบเริ่มต้นต้องเปิดอยู่/).length).toBeGreaterThan(0);
    expect(saveBtn()).toBeDisabled();
    expect(within(sol).getByLabelText(/ตั้งเป็นแบบเริ่มต้น/)).toBeDisabled();
    for (const n of ["แหวนไขว้พลอยไข่ 2 เม็ด", "แหวน TRINITY 3 เม็ด"]) await u.click(within(screen.getByRole("region", { name: n })).getByRole("switch"));
    expect(screen.getAllByText(/ต้องเปิดอย่างน้อย 1 แบบ/).length).toBeGreaterThan(0);
    // ตั้ง default ใหม่หลังเปิดแบบอื่นกลับมา
    await u.click(within(screen.getByRole("region", { name: "แหวน TRINITY 3 เม็ด" })).getByRole("switch"));
    await u.click(within(screen.getByRole("region", { name: "แหวน TRINITY 3 เม็ด" })).getByLabelText(/ตั้งเป็นแบบเริ่มต้น/));
    expect(saveBtn()).toBeEnabled();
  });
  it("U3/U4: เปลี่ยนแรง (890→9000) ต้องติ๊กก่อน · ปุ่มยืนยัน disabled · ติ๊กรีเซ็ตเมื่อเปิด dialog ใหม่ · ส่ง confirmBigChange=true เฉพาะที่ติ๊ก", async () => {
    const u = userEvent.setup();
    render(<ShowcaseTab />);
    await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" });
    await typePrice(u, "แหวนไขว้พลอยไข่ 2 เม็ด", "9000");
    await u.click(saveBtn());
    let dlg = await screen.findByRole("dialog");
    const confirm = () => within(dlg).getByRole("button", { name: "บันทึกและเผยแพร่ทันที" });
    expect(within(dlg).getByText(/ราคาเปลี่ยนมากผิดปกติ/)).toBeInTheDocument();
    expect(confirm()).toBeDisabled();
    await u.click(within(dlg).getByRole("checkbox", { name: "ฉันตรวจแล้ว ราคาถูกต้อง" }));
    expect(confirm()).toBeEnabled();
    await u.click(within(dlg).getByRole("button", { name: "กลับไปแก้" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await u.click(saveBtn());
    dlg = await screen.findByRole("dialog");
    expect(within(dlg).getByRole("checkbox", { name: "ฉันตรวจแล้ว ราคาถูกต้อง" })).not.toBeChecked(); // U4
    expect(confirm()).toBeDisabled();
    await u.click(within(dlg).getByRole("checkbox", { name: "ฉันตรวจแล้ว ราคาถูกต้อง" }));
    A.saveShowcaseSet.mockResolvedValue(okSave(payload(6)));
    await u.click(confirm());
    await waitFor(() => expect(A.saveShowcaseSet).toHaveBeenCalledTimes(1));
    expect(A.saveShowcaseSet.mock.calls[0][0].confirmBigChange).toBe(true);
  });
  it("เท่ากับ 2 เท่าพอดี (890→1780) ไม่ต้องติ๊ก", async () => {
    const u = userEvent.setup();
    render(<ShowcaseTab />);
    await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" });
    await typePrice(u, "แหวนไขว้พลอยไข่ 2 เม็ด", "1780");
    await u.click(saveBtn());
    expect(within(await screen.findByRole("dialog")).queryByRole("checkbox")).toBeNull();
  });
  it("server ตอบ big_change_unconfirmed (pre-check ไม่เห็น) → ค้างใน dialog + บังคับกล่องติ๊ก", async () => {
    const u = userEvent.setup();
    render(<ShowcaseTab />);
    await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" });
    await typePrice(u, "แหวนไขว้พลอยไข่ 2 เม็ด", "900");
    await u.click(saveBtn());
    const dlg = await screen.findByRole("dialog");
    A.saveShowcaseSet.mockResolvedValueOnce({ ok: false, error: "x", code: "big_change_unconfirmed" });
    await u.click(within(dlg).getByRole("button", { name: "บันทึกและเผยแพร่ทันที" }));
    expect(await within(dlg).findByText(/ต้องติ๊กยืนยันก่อนบันทึก/)).toBeInTheDocument();
    expect(within(dlg).getByRole("checkbox")).toBeInTheDocument();
    expect(within(dlg).getByRole("button", { name: "บันทึกและเผยแพร่ทันที" })).toBeDisabled();
  });
  it("U6: กดบันทึกซ้ำระหว่างส่ง → ส่งครั้งเดียว", async () => {
    const u = userEvent.setup();
    render(<ShowcaseTab />);
    await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" });
    await typePrice(u, "แหวนไขว้พลอยไข่ 2 เม็ด", "900");
    await u.click(saveBtn());
    const dlg = await screen.findByRole("dialog");
    let release: (v: unknown) => void = () => undefined;
    A.saveShowcaseSet.mockReturnValue(new Promise((r) => (release = r)));
    const b = within(dlg).getByRole("button", { name: "บันทึกและเผยแพร่ทันที" });
    await u.click(b);
    await u.click(b).catch(() => undefined);
    expect(A.saveShowcaseSet).toHaveBeenCalledTimes(1);
    release(okSave(payload(6)));
    await screen.findByText("บันทึกแล้ว — หน้าลูกค้าอัปเดตแล้ว");
  });
});

describe("ความผิดพลาดตอนบันทึก", () => {
  async function toDialog(u: ReturnType<typeof userEvent.setup>) {
    render(<ShowcaseTab />);
    await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" });
    await typePrice(u, "แหวนไขว้พลอยไข่ 2 เม็ด", "950");
    await u.click(saveBtn());
    return within(await screen.findByRole("dialog"));
  }
  it("stale_version → dialog 'มีคนบันทึกไปก่อน' · เลือกคงที่แก้ → ค่าที่พิมพ์ไม่หาย + ฐานเป็นค่าล่าสุด + ต้องผ่านสรุปอีกรอบ", async () => {
    const u = userEvent.setup();
    const dlg = await toDialog(u);
    A.saveShowcaseSet.mockResolvedValueOnce({ ok: false, error: "x", code: "stale_version" });
    await u.click(dlg.getByRole("button", { name: "บันทึกและเผยแพร่ทันที" }));
    const stale = await screen.findByRole("dialog", { name: "มีคนบันทึกหน้านี้ไปก่อน" });
    expect(within(stale).getByText(/ยังไม่มีอะไรถูกบันทึกจากคุณ/)).toBeInTheDocument();
    const latest = payload(6);
    latest.designs[2] = D("trinity", "แหวน TRINITY 3 เม็ด", 30, { leadDays: 30 });
    A.getShowcaseAdmin.mockResolvedValueOnce({ ok: true, data: latest });
    await u.click(within(stale).getByRole("button", { name: "โหลดค่าล่าสุด แล้วคงที่ฉันแก้ไว้" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(priceInput("แหวนไขว้พลอยไข่ 2 เม็ด")).toHaveValue("950"); // ของฉันคงอยู่
    expect(within(screen.getByRole("region", { name: "แหวน TRINITY 3 เม็ด" })).getByLabelText("ระยะทำ (วัน)")).toHaveValue("30"); // ของเขามา
    await u.click(saveBtn());
    expect(await screen.findByRole("dialog")).toHaveTextContent("฿890 → ฿950"); // สรุปเทียบกับค่าล่าสุด
    A.saveShowcaseSet.mockResolvedValue(okSave(payload(7)));
    await u.click(screen.getByRole("button", { name: "บันทึกและเผยแพร่ทันที" }));
    await waitFor(() => expect(A.saveShowcaseSet).toHaveBeenCalledTimes(2));
    expect(A.saveShowcaseSet.mock.calls[1][0].expectedVersion).toBe(6);
  });
  it("stale + ชนฟิลด์เดียวกัน → ใช้ค่าของเขา + แถบ 'ใช้ค่าของฉัน'", async () => {
    const u = userEvent.setup();
    const dlg = await toDialog(u);
    A.saveShowcaseSet.mockResolvedValueOnce({ ok: false, error: "x", code: "stale_version" });
    await u.click(dlg.getByRole("button", { name: "บันทึกและเผยแพร่ทันที" }));
    const stale = await screen.findByRole("dialog", { name: "มีคนบันทึกหน้านี้ไปก่อน" });
    const latest = payload(6);
    latest.designs[1] = D("bypass2", "แหวนไขว้พลอยไข่ 2 เม็ด", 20, { priceThb: 990 });
    A.getShowcaseAdmin.mockResolvedValueOnce({ ok: true, data: latest });
    await u.click(within(stale).getByRole("button", { name: "โหลดค่าล่าสุด แล้วคงที่ฉันแก้ไว้" }));
    await waitFor(() => expect(priceInput("แหวนไขว้พลอยไข่ 2 เม็ด")).toHaveValue("990"));
    expect(screen.getByText(/คนอื่นแก้ราคา .* เป็น ฿990 \(คุณพิมพ์ ฿950\)/)).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "ใช้ค่าของฉัน" }));
    expect(priceInput("แหวนไขว้พลอยไข่ 2 เม็ด")).toHaveValue("950");
  });
  it("stale + ทิ้งที่แก้ → โหลดค่าล่าสุดล้วน", async () => {
    const u = userEvent.setup();
    const dlg = await toDialog(u);
    A.saveShowcaseSet.mockResolvedValueOnce({ ok: false, error: "x", code: "stale_version" });
    await u.click(dlg.getByRole("button", { name: "บันทึกและเผยแพร่ทันที" }));
    const stale = await screen.findByRole("dialog", { name: "มีคนบันทึกหน้านี้ไปก่อน" });
    A.getShowcaseAdmin.mockResolvedValueOnce({ ok: true, data: payload(6) });
    await u.click(within(stale).getByRole("button", { name: "ทิ้งที่ฉันแก้ ใช้ค่าล่าสุด" }));
    await waitFor(() => expect(priceInput("แหวนไขว้พลอยไข่ 2 เม็ด")).toHaveValue("890"));
  });
  it("ไม่มี hint (เน็ตหลุด) → 'ไม่แน่ใจว่าบันทึกแล้วหรือไม่' ค่าที่พิมพ์ไม่หาย · ปุ่มโหลดมาเทียบ", async () => {
    const u = userEvent.setup();
    const dlg = await toDialog(u);
    A.saveShowcaseSet.mockResolvedValueOnce({ ok: false, error: "x", code: "unknown_outcome" });
    await u.click(dlg.getByRole("button", { name: "บันทึกและเผยแพร่ทันที" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("ไม่แน่ใจว่าบันทึกแล้วหรือไม่");
    expect(priceInput("แหวนไขว้พลอยไข่ 2 เม็ด")).toHaveValue("950");
    expect(screen.getByRole("button", { name: "โหลดค่าล่าสุดมาเทียบ" })).toBeInTheDocument();
    // DB บันทึกแล้วจริง → โหลดมาเทียบ: ค่าที่พิมพ์ตรงกับ DB = ไม่เหลือ diff
    const saved = payload(6);
    saved.designs[1] = D("bypass2", "แหวนไขว้พลอยไข่ 2 เม็ด", 20, { priceThb: 950 });
    A.getShowcaseAdmin.mockResolvedValueOnce({ ok: true, data: saved });
    await u.click(screen.getByRole("button", { name: "โหลดค่าล่าสุดมาเทียบ" }));
    await waitFor(() => expect(screen.getByText("ยังไม่มีอะไรเปลี่ยน")).toBeInTheDocument());
  });
  it("action โยน (network) → เหมือนไม่แน่ใจผล ไม่ใช่ 'ล้มเหลว'", async () => {
    const u = userEvent.setup();
    const dlg = await toDialog(u);
    A.saveShowcaseSet.mockRejectedValueOnce(new Error("net"));
    await u.click(dlg.getByRole("button", { name: "บันทึกและเผยแพร่ทันที" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("ไม่แน่ใจว่าบันทึกแล้วหรือไม่");
  });
  it("hint ของ DB (price_invalid) → ข้อความไทยใน banner · ค่าที่พิมพ์ไม่หาย", async () => {
    const u = userEvent.setup();
    const dlg = await toDialog(u);
    A.saveShowcaseSet.mockResolvedValueOnce({ ok: false, error: "x", code: "price_invalid" });
    await u.click(dlg.getByRole("button", { name: "บันทึกและเผยแพร่ทันที" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("ราคาไม่ถูกต้อง");
    expect(priceInput("แหวนไขว้พลอยไข่ 2 เม็ด")).toHaveValue("950");
  });
});

describe("ลำดับ ▲▼ · ประวัติ", () => {
  it("▲ แถวแรก / ▼ แถวสุดท้ายถูกปิด · ย้ายแล้วลำดับเปลี่ยน + อ่านผ่าน aria-live · บันทึกส่ง sort แค่ 2 แถวที่ต่างจากเดิม", async () => {
    const u = userEvent.setup();
    render(<ShowcaseTab />);
    await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" });
    expect(screen.getByRole("button", { name: "เลื่อน เม็ดเดี่ยว (1 เม็ด) ขึ้น" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "เลื่อน แหวน TRINITY 3 เม็ด ลง" })).toBeDisabled();
    await u.click(screen.getByRole("button", { name: "เลื่อน แหวน TRINITY 3 เม็ด ขึ้น" }));
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["เม็ดเดี่ยว (1 เม็ด)", "แหวน TRINITY 3 เม็ด", "แหวนไขว้พลอยไข่ 2 เม็ด"]);
    expect(screen.getByText("ย้าย แหวน TRINITY 3 เม็ด ไปลำดับที่ 2 จาก 3")).toBeInTheDocument();
    expect(screen.getByText(/แก้ 2 แบบ/)).toBeInTheDocument();
    await u.click(saveBtn());
    A.saveShowcaseSet.mockResolvedValue(okSave(payload(6)));
    await u.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "บันทึกและเผยแพร่ทันที" }));
    await waitFor(() => expect(A.saveShowcaseSet).toHaveBeenCalled());
    const items = A.saveShowcaseSet.mock.calls[0][0].items as { key: string; sort: number }[];
    expect(Object.fromEntries(items.map((i) => [i.key, i.sort]))).toEqual({ solitaire: 10, trinity: 20, bypass2: 30 });
  });
  it("ประวัติ: เวลาไทย + ใครแก้ + ประโยคราคา · ประวัติราคาต่อแบบอยู่ในการ์ด", async () => {
    const u = userEvent.setup();
    render(<ShowcaseTab />);
    await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" });
    expect(screen.getAllByText(/ประวัติราคา \(1\)/).length).toBeGreaterThan(0);
    await u.click(screen.getByRole("button", { name: "ประวัติ" }));
    expect(screen.getByText("1 ธ.ค. 69 14:05", { exact: false })).toBeInTheDocument();
    expect(screen.getByText(/owner@example.test/)).toBeInTheDocument();
    expect(screen.getByText("ราคา bypass2 ฿790 → ฿890")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "บันทึกการเปลี่ยนแปลง" })).toBeNull();
  });
  it("ประวัติว่าง → 'ยังไม่มีการแก้ไข'", async () => {
    const u = userEvent.setup();
    A.getShowcaseAdmin.mockResolvedValueOnce({ ok: true, data: payload(0, { audit: [] }) });
    render(<ShowcaseTab />);
    await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" });
    await u.click(screen.getByRole("button", { name: "ประวัติ" }));
    expect(screen.getByText("ยังไม่มีการแก้ไข")).toBeInTheDocument();
  });
  it("dirty → แจ้งผ่าน onDirtyChange · ล้างที่แก้ → กลับ clean", async () => {
    const u = userEvent.setup();
    const onDirty = vi.fn();
    render(<ShowcaseTab onDirtyChange={onDirty} />);
    await screen.findByRole("region", { name: "เม็ดเดี่ยว (1 เม็ด)" });
    await typePrice(u, "แหวนไขว้พลอยไข่ 2 เม็ด", "900");
    expect(onDirty).toHaveBeenLastCalledWith(true);
    await u.click(screen.getByRole("button", { name: "ล้างที่แก้" }));
    expect(onDirty).toHaveBeenLastCalledWith(false);
    expect(priceInput("แหวนไขว้พลอยไข่ 2 เม็ด")).toHaveValue("890");
  });
});
