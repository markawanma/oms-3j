// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const deleteOemRequest = vi.fn();
const push = vi.fn();
vi.mock("@/lib/actions/oem-requests", () => ({ deleteOemRequest: (...a: unknown[]) => deleteOemRequest(...a) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

import { ToastProvider } from "@/components/ui/Toast";
import { OemRequestDeleteButton } from "./OemRequestDeleteButton";

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);
const ui = () =>
  render(
    <ToastProvider>
      <OemRequestDeleteButton id="r-1" status="new" hasQuote={false} />
    </ToastProvider>
  );
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("OemRequestDeleteButton", () => {
  it("ต้องยืนยันก่อนลบ · ยกเลิกได้", () => {
    ui();
    click("ลบคำขอนี้");
    expect(deleteOemRequest).not.toHaveBeenCalled();
    click("ยกเลิก");
    expect(screen.queryByRole("button", { name: "ยืนยันลบ" })).toBeNull();
  });

  it("ยืนยันแล้วลบและกลับหน้ารายการ · ล้มแสดงข้อความ ไม่เปลี่ยนหน้า", async () => {
    deleteOemRequest.mockResolvedValueOnce({ ok: false, error: "ลบไม่สำเร็จ" });
    ui();
    click("ลบคำขอนี้");
    click("ยืนยันลบ");
    await screen.findByText("ลบไม่สำเร็จ");
    expect(push).not.toHaveBeenCalled();
    deleteOemRequest.mockResolvedValueOnce({ ok: true, data: undefined });
    await waitFor(() => expect((screen.getByRole("button", { name: "ยืนยันลบ" }) as HTMLButtonElement).disabled).toBe(false));
    click("ยืนยันลบ");
    await waitFor(() => expect(push).toHaveBeenCalledWith("/oem/requests?status=new"));
    expect(deleteOemRequest).toHaveBeenLastCalledWith("r-1");
  });
});
