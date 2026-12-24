import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const rpc = vi.fn();
const upload = vi.fn();
const notify = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  getServiceClient: () => ({ schema: () => ({ rpc }), storage: { from: () => ({ upload }) } }),
}));
vi.mock("@/lib/oem-estimate/notify", () => ({ notifyNewRequest: (...a: unknown[]) => notify(...a) }));
const afterTasks: (() => Promise<unknown>)[] = [];
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (task: () => Promise<unknown>) => void afterTasks.push(task),
}));

import { POST } from "./route";

const KEY = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const item = { kind: "แหวน", metal: "silver", qty: 50, weightG: null, polish: "เรียบ", plating: null, gemTier: null, gemCount: 0, hasGems: false };
const payload = { name: "ทดสอบ", phone: "000-000-0000", items: [item] };
// JPEG โครงสร้างขั้นต่ำ: SOI · SOF0 · SOS · ข้อมูล · EOI
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, 0, 1, 0, 1, 1, 1, 0x11, 0, 0xff, 0xda, 0, 8, 1, 1, 0, 0, 0x3f, 0, 0x12, 0xff, 0xd9]);

async function req(o: { payload?: unknown; clientKey?: string; hp?: string; photos?: Uint8Array[]; headers?: Record<string, string> } = {}) {
  const form = new FormData();
  form.set("clientKey", o.clientKey ?? KEY);
  form.set("hp", o.hp ?? "");
  form.set("payload", typeof o.payload === "string" ? o.payload : JSON.stringify(o.payload ?? payload));
  for (const p of o.photos ?? []) form.append("photos", new Blob([new Uint8Array(p)], { type: "image/jpeg" }), "a.jpg");
  const encoded = new Response(form);
  return new NextRequest("http://localhost/api/oem-estimate/submit", {
    method: "POST",
    headers: { host: "localhost", origin: "http://localhost", "content-type": encoded.headers.get("content-type")!, ...o.headers },
    body: await encoded.arrayBuffer(),
  });
}

const saved = (patch: Record<string, unknown> = {}) => ({
  data: {
    status: "ok", id: "req-1", duplicate: false, total_thb: null, photo_count: 0, email_status: "pending",
    record: { created_at: "t", name: "ทดสอบ", phone: "000-000-0000", line_id: null, email: null, detail: null, items: [] },
    ...patch,
  },
  error: null,
});
const calls = (name: string) => rpc.mock.calls.filter((c) => c[0] === name).map((c) => c[1]);
let submitResult = saved();
let quota = 3;

beforeEach(() => {
  vi.stubEnv("DEV_SHOP_ID", "shop-1");
  vi.spyOn(console, "error").mockImplementation(() => {});
  submitResult = saved();
  quota = 3;
  afterTasks.length = 0;
  rpc.mockReset().mockImplementation(async (name: string) => (name === "oem_web_request_submit" ? submitResult : { data: name === "oem_web_photo_take" ? quota : null, error: null }));
  upload.mockReset().mockResolvedValue({ error: null });
  notify.mockReset().mockResolvedValue("sent");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/oem-estimate/submit", () => {
  it("ลบคำขอหมดอายุหลังตอบลูกค้า · ล้มแล้วไม่โยน · ส่งไม่สำเร็จ = ไม่เก็บกวาด", async () => {
    expect((await POST(await req())).status).toBe(200);
    expect(calls("oem_web_request_claim")).toEqual([]);
    rpc.mockResolvedValue({ data: null, error: { code: "boom" } });
    await expect(afterTasks[0]()).resolves.toBeUndefined();
    expect(calls("oem_web_request_claim")).toHaveLength(1);
    afterTasks.length = 0;
    expect((await POST(await req())).status).toBe(500);
    expect(afterTasks).toHaveLength(0);
  });

  it("บันทึกก่อน แล้วค่อยรูป แล้วค่อยเมล · ตอบเฉพาะ 3 field", async () => {
    const res = await POST(await req({ photos: [JPEG, JPEG] }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, totalThb: null, photosSaved: 2 });
    expect(rpc.mock.calls[0][0]).toBe("oem_web_request_submit");
    expect(rpc.mock.invocationCallOrder[0]).toBeLessThan(upload.mock.invocationCallOrder[0]);
    expect(upload.mock.invocationCallOrder[1]).toBeLessThan(notify.mock.invocationCallOrder[0]);
    expect(upload.mock.calls.map((c) => c[0])).toEqual(["shop-1/req-1/1.jpg", "shop-1/req-1/2.jpg"]);
    expect(calls("oem_web_request_mark").map((a) => a.p_email_status)).toEqual([null, "sent"]);
  });

  it("โควตารูปรายวันหมด/เหลือไม่ครบ: คำขอยังสำเร็จ เก็บเท่าที่ได้", async () => {
    quota = 1;
    expect(await (await POST(await req({ photos: [JPEG, JPEG] }))).json()).toEqual({ ok: true, totalThb: null, photosSaved: 1 });
    quota = 0;
    upload.mockClear();
    expect(await (await POST(await req({ photos: [JPEG] }))).json()).toEqual({ ok: true, totalThb: null, photosSaved: 0 });
    expect(upload).not.toHaveBeenCalled();
  });

  it("มิติรูปเกินเพดาน = ปฏิเสธ ไม่แตะ DB · ขอบ 1608 รับ", async () => {
    // byte 7-8 = สูง, 9-10 = กว้าง ของ SOF0 ใน fixture
    const sized = (px: number) => Uint8Array.from(JPEG, (b, i) => (i === 9 ? px >> 8 : i === 10 ? px & 0xff : b));
    expect((await POST(await req({ photos: [sized(1609)] }))).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
    expect((await POST(await req({ photos: [sized(1608)] }))).status).toBe(200);
  });

  it("รูปและเมลล้ม: คำขอยังสำเร็จ", async () => {
    upload.mockResolvedValue({ error: { message: "down" } });
    notify.mockResolvedValue("failed");
    const res = await POST(await req({ photos: [JPEG] }));
    expect(await res.json()).toEqual({ ok: true, totalThb: null, photosSaved: 0 });
    expect(calls("oem_web_request_mark").map((a) => a.p_email_status)).toEqual(["failed"]);
  });

  it("กดซ้ำ: ไม่อัปโหลดซ้ำ ไม่ส่งเมลซ้ำ", async () => {
    submitResult = saved({ duplicate: true, photo_count: 1, email_status: "sent", total_thb: 2000 });
    const res = await POST(await req({ photos: [JPEG] }));
    expect(await res.json()).toEqual({ ok: true, totalThb: 2000, photosSaved: 1 });
    expect(upload).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it("honeypot: ตอบสำเร็จแต่ไม่แตะอะไร", async () => {
    const res = await POST(await req({ hp: "bot", payload: "{" }));
    expect(await res.json()).toEqual({ ok: true, totalThb: null, photosSaved: 0 });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["ข้าม origin", { headers: { origin: "http://evil.example" } }, 403],
    ["ไม่ใช่ multipart", { headers: { "content-type": "application/json" } }, 400],
    ["clientKey ผิด", { clientKey: "x" }, 400],
    ["payload ไม่ใช่ JSON", { payload: "{" }, 400],
    ["key เกิน", { payload: { ...payload, shownTotal: 1 } }, 400],
    ["ไม่มีช่องติดต่อ", { payload: { name: "ก", items: [item] } }, 400],
    ["รูปเกิน 3", { photos: [JPEG, JPEG, JPEG, JPEG] }, 400],
    ["ไม่ใช่ JPEG", { photos: [Uint8Array.from([0x89, 0x50, 0x4e, 0x47])] }, 400],
    ["JPEG โครงสร้างพัง", { photos: [Uint8Array.from([0xff, 0xd8, 0xff, 0x00])] }, 400],
    ["body เกิน 4 MB", { photos: [new Uint8Array(4 * 1024 * 1024 + 1)] }, 413],
  ] as const)("%s -> ไม่แตะ DB", async (_name, options, status) => {
    const res = await POST(await req(options as Parameters<typeof req>[0]));
    expect(res.status).toBe(status);
    expect(rpc).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });

  it("rate limit -> 429 ไม่อัปโหลด ไม่ส่งเมล", async () => {
    submitResult = { data: { status: "rate_limited" }, error: null } as never;
    expect((await POST(await req({ photos: [JPEG] }))).status).toBe(429);
    expect(upload).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it("DB ล่ม -> 500 ข้อความกลาง", async () => {
    submitResult = { data: null, error: { code: "08006", message: "secret detail" } } as never;
    const res = await POST(await req());
    expect(await res.json()).toEqual({ ok: false, reason: "server" });
    expect(res.status).toBe(500);
  });
});
