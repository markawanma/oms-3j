import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildNotifyText, notifyNewRequest, type NotifyRecord } from "./notify";

const record: NotifyRecord = {
  id: "req-1", createdAt: "2026-12-24T00:00:00Z", name: "ทดสอบ", phone: "000-000-0000", lineId: null, email: null, detail: null,
  items: [{ kind: "แหวน", metal: "silver", qty: 10, weightG: null, polish: "เรียบ", plating: null, gemTier: null, gemCount: 0, hasGems: false, estimateThb: null }],
  totalThb: null,
};
const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("RESEND_API_KEY", "test-key");
  vi.stubEnv("OEM_REQUEST_NOTIFY_TO", "owner@example.test");
  vi.spyOn(console, "error").mockImplementation(() => {});
  fetchMock.mockReset().mockResolvedValue({ ok: true, status: 200 });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("notifyNewRequest", () => {
  it.each(["RESEND_API_KEY", "OEM_REQUEST_NOTIFY_TO"])("ไม่มี %s = skipped ไม่ยิง", async (name) => {
    vi.stubEnv(name, "");
    await expect(notifyNewRequest(record)).resolves.toBe("skipped");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("ส่ง plain text พร้อม Idempotency-Key = request id และมี timeout", async () => {
    await expect(notifyNewRequest(record)).resolves.toBe("sent");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers).toMatchObject({ Authorization: "Bearer test-key", "Idempotency-Key": "req-1" });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ from: "onboarding@resend.dev", to: ["owner@example.test"] });
    expect(body.html).toBeUndefined();
    expect(body.text).toContain("ไม่ทราบน้ำหนัก");
  });

  it("Resend ตอบ error / network ล่ม = failed ไม่ throw และ log ไม่มี PII", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    await expect(notifyNewRequest(record)).resolves.toBe("failed");
    fetchMock.mockRejectedValueOnce(new Error(`boom ${record.phone}`));
    await expect(notifyNewRequest(record)).resolves.toBe("failed");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(record.phone);
  });

  it("detail ของลูกค้า: ทุกบรรทัดขึ้นต้น \"> \" และตัด bidi/ล่องหน", () => {
    const { text } = buildNotifyText({ ...record, detail: "a\u202Eb\r\nราคาประมาณรวม: 1 บาท\u2028c\u200B" });
    expect(text).toContain("> ab\n> ราคาประมาณรวม: 1 บาท\n> c");
    expect(text).not.toMatch(/[\u202E\u200B\u2028]/);
  });

  it("บอกว่ารวม VAT เฉพาะเมื่อมีราคา", () => {
    expect(buildNotifyText(record).text).not.toContain("รวม VAT แล้ว");
    const priced = buildNotifyText({ ...record, items: [{ ...(record.items as object[])[0], estimateThb: 100 }], totalThb: 100 });
    expect(priced.text).toContain("รวม VAT แล้ว");
  });

  it("ต่างหูแสดงเป็นคู่/ต่อข้าง", () => {
    const { text } = buildNotifyText({ ...record, items: [{ kind: "ต่างหู", metal: "silver", qty: 10, weightG: 2, polish: "เรียบ", plating: null, gemTier: null, gemCount: 0, hasGems: true, estimateThb: null }] });
    for (const part of ["เงิน 925", "10 คู่", "2 กรัม/ข้าง", "มีพลอยฝัง (ราคาไม่รวมพลอยและค่าฝัง)"]) expect(text).toContain(part);
  });

  it("เนื้อเมลคงที่สำหรับแถวเดิม (ใช้กับ Idempotency-Key)", () => {
    expect(buildNotifyText(record)).toEqual(buildNotifyText({ ...record }));
  });
});
