import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const remove = vi.fn();
const from = vi.fn(() => ({ remove }));
vi.mock("@/lib/supabase/server", () => ({ getServiceClient: () => ({ schema: () => ({ rpc }), storage: { from } }) }));

import { PHOTO_BUCKET, deleteOemRequests, purgeExpiredOemRequests } from "./purge";

const calls: string[] = [];
beforeEach(() => {
  calls.length = 0;
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  remove.mockImplementation(async () => (calls.push("remove"), { error: null }));
  rpc.mockImplementation(async (name: string) => (calls.push(name), { data: name.endsWith("claim") ? ["a", "b"] : 2, error: null }));
});
afterEach(() => vi.restoreAllMocks());

describe("purgeExpiredOemRequests", () => {
  it("จองก่อน → ลบรูป → ลบแถว เฉพาะที่หมดอายุ", async () => {
    await purgeExpiredOemRequests("s");
    expect(calls).toEqual(["oem_web_request_claim", "remove", "oem_web_request_delete"]);
    expect(from).toHaveBeenCalledWith(PHOTO_BUCKET);
    expect(remove).toHaveBeenCalledWith(["s/a/1.jpg", "s/a/2.jpg", "s/a/3.jpg", "s/b/1.jpg", "s/b/2.jpg", "s/b/3.jpg"]);
    expect(rpc).toHaveBeenLastCalledWith("oem_web_request_delete", { p_shop_id: "s", p_ids: ["a", "b"], p_expired_only: true });
  });

  it("ไม่มีรายการหมดอายุ = ไม่แตะ Storage", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    await purgeExpiredOemRequests("s");
    expect(remove).not.toHaveBeenCalled();
  });

  it("ลบรูปไม่สำเร็จ = ไม่ลบแถว และไม่โยน error", async () => {
    remove.mockResolvedValue({ error: { message: "down" } });
    await expect(purgeExpiredOemRequests("s")).resolves.toBeUndefined();
    expect(calls).toEqual(["oem_web_request_claim"]);
  });

  it("DB ล่ม/ยังไม่ apply หรือ client โยน = ไม่โยนต่อ", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST202" } });
    await expect(purgeExpiredOemRequests("s")).resolves.toBeUndefined();
    rpc.mockRejectedValueOnce(new Error("network"));
    await expect(purgeExpiredOemRequests("s")).resolves.toBeUndefined();
  });
});

describe("deleteOemRequests", () => {
  it("DB ลบแถวล้ม = โยน error ให้ผู้เรียก", async () => {
    rpc.mockResolvedValueOnce({ data: ["a"], error: null }).mockResolvedValueOnce({ data: null, error: { code: "x" } });
    await expect(deleteOemRequests("s", "a")).rejects.toEqual({ code: "x" });
  });
});
