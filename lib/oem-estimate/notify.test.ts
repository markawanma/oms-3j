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
  vi.stubEnv("LINE_CHANNEL_ACCESS_TOKEN", "test-token");
  vi.stubEnv("OEM_REQUEST_LINE_TO", "test-recipient");
  vi.spyOn(console, "error").mockImplementation(() => {});
  fetchMock.mockReset().mockResolvedValue({ ok: true, status: 200 });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("notifyNewRequest", () => {
  it.each(["LINE_CHANNEL_ACCESS_TOKEN", "OEM_REQUEST_LINE_TO"])("ไม่มี %s = skipped ไม่ยิง", async (name) => {
    vi.stubEnv(name, "");
    await expect(notifyNewRequest(record)).resolves.toBe("skipped");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("ส่ง plain text พร้อม X-Line-Retry-Key = request id และมี timeout", async () => {
    await expect(notifyNewRequest(record)).resolves.toBe("sent");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.line.me/v2/bot/message/push");
    expect(init.headers).toMatchObject({ Authorization: "Bearer test-token", "X-Line-Retry-Key": "req-1" });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ to: "test-recipient", messages: [{ type: "text" }] });
    expect(body.messages[0].text).toContain("ไม่ทราบน้ำหนัก");
    expect(body.messages[0].text).toContain("https://app.3jthailand.com/oem/requests");
  });

  it("LINE ตอบ error / network ล่ม = failed ไม่ throw และ log ไม่มี PII", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    await expect(notifyNewRequest(record)).resolves.toBe("failed");
    fetchMock.mockRejectedValueOnce(new Error(`boom ${record.phone}`));
    await expect(notifyNewRequest(record)).resolves.toBe("failed");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(record.phone);
  });

  it("409 (retry key ซ้ำ) = ส่งไปแล้ว · ข้อความยาวถูกตัดที่ 5000", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 409 });
    await expect(notifyNewRequest({ ...record, detail: "x".repeat(9000) })).resolves.toBe("sent");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).messages[0].text).toHaveLength(5000);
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

  it("ข้อความคงที่สำหรับแถวเดิม (ใช้กับ retry key)", () => {
    expect(buildNotifyText(record)).toEqual(buildNotifyText({ ...record }));
  });
});
