// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const resize = vi.fn();
vi.mock("@/lib/images/client", () => ({
  resizeImageVariant: (...a: unknown[]) => resize(...a),
  ImageTooLargeError: class extends Error {},
  SourceImageTooLargeError: class extends Error {},
}));

import { EstimateProvider } from "./_components/EstimateProvider";
import { FlipPhotoCard } from "./_components/FlipPhotoCard";
import { OemEstimateForm } from "./OemEstimateForm";
import { LINE_OA_URL } from "@/lib/shop/line";

const fetchMock = vi.fn();
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers });

beforeEach(() => {
  fetchMock.mockReset();
  resize.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const mount = () =>
  render(
    <EstimateProvider>
      <FlipPhotoCard name="ต่างหู" kind="ต่างหู" icon={null} showPlaceholder />
      <OemEstimateForm />
    </EstimateProvider>
  );
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const radio = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
function fillDesign(kind = "แหวน") {
  radio(kind);
  radio("เงิน 925");
  type(/^จำนวน \(/, "3");
  type(/^น้ำหนักต่อ/, "2");
}
function fillContact() {
  type("ชื่อ *", "ลูกค้า ทดสอบ");
  type("LINE ID", "tester");
}
const sent = (i: number) => fetchMock.mock.calls[i][1].body as FormData;

describe("OemEstimateForm", () => {
  it("การ์ด prefill เฉพาะแบบที่ยังไม่ได้แก้ · ต่างหูขึ้นป้ายคู่/ต่อข้าง", async () => {
    mount();
    fireEvent.click(screen.getByRole("link", { name: /ต่างหู/ }));
    await waitFor(() => expect((screen.getByRole("radio", { name: "ต่างหู" }) as HTMLInputElement).checked).toBe(true));
    expect(screen.getByLabelText("จำนวน (คู่)")).toBeTruthy();
    expect(screen.getByLabelText("น้ำหนักต่อข้าง (กรัม)")).toBeTruthy();

    radio("แหวน");
    fireEvent.click(screen.getByRole("link", { name: /ต่างหู/ }));
    expect((screen.getByRole("radio", { name: "แหวน" }) as HTMLInputElement).checked).toBe(true);
  });

  it("ส่ง item แบบคู่/ไม่ทราบน้ำหนัก/มีพลอย และแสดงข้อความไม่มีราคาแบบเดียว", async () => {
    fetchMock.mockResolvedValue(json({ items: [{ estimateThb: null }], totalThb: null }));
    mount();
    radio("ต่างหู");
    radio("ทองเหลือง");
    type("จำนวน (คู่)", "4");
    fireEvent.click(screen.getByLabelText("ไม่ทราบน้ำหนัก"));
    fireEvent.click(screen.getByLabelText("มีพลอยฝัง"));
    click("คิดราคาประมาณ");
    await screen.findByText("ทีมจะเสนอราคาให้");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).items).toEqual([
      { kind: "ต่างหู", metal: "brass", qty: 4, weightG: null, polish: "ปานกลาง", plating: null, gemTier: null, gemCount: 0, hasGems: true },
    ]);
    expect(screen.queryByText("ยังไม่รวมพลอยและค่าฝัง")).toBeNull();
  });

  it("มีราคา + มีพลอย ต้องบอกว่ายังไม่รวม · แก้ค่าแล้วตัวเลขหาย", async () => {
    fetchMock.mockResolvedValue(json({ items: [{ estimateThb: 1234 }], totalThb: 1234 }));
    mount();
    fillDesign();
    fireEvent.click(screen.getByLabelText("มีพลอยฝัง"));
    click("คิดราคาประมาณ");
    await screen.findByText("1,234");
    expect(screen.getByText("ยังไม่รวมพลอยและค่าฝัง")).toBeTruthy();
    expect(screen.getByText("ราคาประมาณ ไม่ใช่ใบเสนอราคา")).toBeTruthy();
    expect(screen.getByText("รวม VAT แล้ว")).toBeTruthy();
    type("จำนวน (ชิ้น)", "9");
    expect(screen.queryByText("1,234")).toBeNull();
    expect(screen.getByText("ข้อมูลเปลี่ยนแล้ว กดคิดราคาอีกครั้ง")).toBeTruthy();
  });

  it("คำตอบราคาที่มาช้าหลังแก้ค่าถูกทิ้ง", async () => {
    let resolve!: (r: Response) => void;
    fetchMock.mockReturnValue(new Promise((r) => (resolve = r)));
    mount();
    fillDesign();
    click("คิดราคาประมาณ");
    type("จำนวน (ชิ้น)", "9");
    await act(async () => resolve(json({ items: [{ estimateThb: 555 }], totalThb: 555 })));
    expect(screen.queryByText("555")).toBeNull();
  });

  it("429 ของราคา: นับถอยหลังจาก Retry-After และยังส่งได้", async () => {
    fetchMock.mockResolvedValue(json({ ok: false, reason: "rate_limited" }, 429, { "Retry-After": "30" }));
    mount();
    fillDesign();
    click("คิดราคาประมาณ");
    await screen.findByRole("button", { name: /รอ 30 วินาที/ });
    expect(screen.getByRole("button", { name: "ส่งให้ทีมเสนอราคา" }).hasAttribute("disabled")).toBe(false);
  });

  it("กดส่งทั้งที่ว่าง: ไม่ยิง API ชี้ช่องแรกที่ผิด", async () => {
    mount();
    click("ส่งให้ทีมเสนอราคา");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByText("เลือกประเภทงาน")).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("radio", { name: "แหวน" })));
  });

  it("ส่งพลาด: ข้อมูลอยู่ครบ · ลองใหม่ใช้ clientKey เดิม · แก้แล้วเปลี่ยน · สำเร็จแทนฟอร์ม", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ ok: false, reason: "server" }, 500))
      .mockResolvedValueOnce(json({ ok: false, reason: "rate_limited" }, 429))
      .mockResolvedValueOnce(json({ ok: false, reason: "server" }, 500))
      .mockResolvedValueOnce(json({ ok: true, totalThb: 100, photosSaved: 0 }));
    mount();
    fillDesign();
    fillContact();
    click("ส่งให้ทีมเสนอราคา");
    await screen.findByText(/ส่งไม่สำเร็จ ข้อมูลของคุณยังอยู่/);
    expect((screen.getByLabelText("LINE ID") as HTMLInputElement).value).toBe("tester");
    click("ส่งให้ทีมเสนอราคา");
    await screen.findByText(/ส่งถี่เกินไป/);
    type("รายละเอียดเพิ่มเติม", "เพิ่ม");
    click("ส่งให้ทีมเสนอราคา");
    await screen.findByText(/ส่งไม่สำเร็จ/);
    click("ส่งให้ทีมเสนอราคา");
    await screen.findByText("ส่งข้อมูลเรียบร้อย");

    const keys = [0, 1, 2, 3].map((i) => sent(i).get("clientKey"));
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
    expect(keys[3]).toBe(keys[2]);
    expect(sent(0).get("hp")).toBe("");
    expect(screen.queryByText("100")).toBeNull(); // จอสำเร็จไม่แสดงราคา
  });

  it("กดส่งรัวๆ ยิงครั้งเดียว", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    mount();
    fillDesign();
    fillContact();
    click("ส่งให้ทีมเสนอราคา");
    fireEvent.click(screen.getByRole("button", { name: "กำลังส่ง…" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("รูป: เกิน 3 รับ 3 รูปแรก · ย่อด้านยาว 1600 · รูปเปิดไม่ได้ถูกถอด · รูปที่หายฝั่ง server ถูกแจ้ง", async () => {
    resize.mockResolvedValue({ blob: new Blob(["x"], { type: "image/jpeg" }) });
    fetchMock.mockResolvedValue(json({ ok: true, totalThb: null, photosSaved: 2 }));
    mount();
    const input = screen.getByTestId("oem-photo-input");
    const file = (n: number) => new File(["a"], `${n}.jpg`, { type: "image/jpeg" });
    fireEvent.change(input, { target: { files: [1, 2, 3, 4].map(file) } });
    await screen.findByText("ครบ 3 รูปแล้ว");
    expect(screen.getByText(/รับไว้เฉพาะรูปแรก/)).toBeTruthy();
    expect(resize).toHaveBeenCalledTimes(3);
    expect(resize.mock.calls[0][1]).toBe(1600);

    click("ลบรูปที่ 1");
    resize.mockRejectedValueOnce(new Error("HEIC"));
    fireEvent.change(input, { target: { files: [file(5)] } });
    await screen.findByText("เปิดรูปนี้ไม่ได้ ลองใช้ JPG หรือ PNG");
    fireEvent.change(input, { target: { files: [file(6)] } });
    await screen.findByText("ครบ 3 รูปแล้ว");
    await waitFor(() => expect(screen.getAllByRole("img", { name: /รูปที่/ })).toHaveLength(3));

    fillDesign();
    fillContact();
    click("ส่งให้ทีมเสนอราคา");
    await screen.findByText(/อัปโหลดไม่สำเร็จ 1 รูป/);
    expect(sent(0).getAll("photos")).toHaveLength(3);
  });

  it("ตัวช่วยน้ำหนักมีเฉพาะแหวน และปุ่มใส่ 3 กรัมให้ · ปุ่มส่งแบบทาง LINE สองจุด", () => {
    mount();
    radio("กำไล");
    expect(screen.queryByRole("button", { name: "ใช้ 3 กรัม" })).toBeNull();
    radio("แหวน");
    fireEvent.click(screen.getByLabelText("ไม่ทราบน้ำหนัก"));
    click("ใช้ 3 กรัม");
    expect((screen.getByLabelText("น้ำหนักต่อชิ้น (กรัม)") as HTMLInputElement).value).toBe("3");
    expect((screen.getByLabelText("ไม่ทราบน้ำหนัก") as HTMLInputElement).checked).toBe(false);
    const links = screen.getAllByRole("link", { name: "ส่งแบบทาง LINE" });
    expect(links.map((a) => a.getAttribute("href"))).toEqual([LINE_OA_URL, LINE_OA_URL]);
  });

  it("สูงสุด 5 แบบ · ลบแบบที่มีข้อมูลต้องยืนยัน", () => {
    mount();
    for (let i = 0; i < 4; i++) click("+ เพิ่มแบบ");
    expect(screen.queryByRole("button", { name: "+ เพิ่มแบบ" })).toBeNull();
    expect(screen.getByText(/ครบ 5 แบบแล้ว/)).toBeTruthy();
    radio("แหวน"); // แบบที่ 5 เปิดอยู่
    click("ลบแบบที่ 5");
    expect(screen.getByText("ลบแบบที่ 5?")).toBeTruthy();
    click("ยืนยันลบ");
    expect(screen.getByRole("button", { name: "+ เพิ่มแบบ" })).toBeTruthy();
  });
});
