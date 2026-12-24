// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const save = vi.fn();
vi.mock("@/lib/actions/oem-requests", () => ({ saveOemWebSetting: (...a: unknown[]) => save(...a) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import { ToastProvider } from "@/components/ui/Toast";
import { OemWebSettingSection } from "./OemWebSettingSection";

afterEach(() => {
  cleanup();
  save.mockReset();
});
const ui = (setting: Parameters<typeof OemWebSettingSection>[0]["setting"], loadError: string | null = null) =>
  render(
    <ToastProvider>
      <OemWebSettingSection setting={setting} loadError={loadError} />
    </ToastProvider>
  );
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole("button", { name: "บันทึกการตั้งค่าหน้าเว็บ" }));

describe("OemWebSettingSection", () => {
  it("โหลดไม่สำเร็จ = ไม่มีปุ่มบันทึก", () => {
    ui(null, "โหลดพัง");
    expect(screen.getByText("โหลดพัง")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "บันทึกการตั้งค่าหน้าเว็บ" })).toBeNull();
  });

  it("โหลดพังแล้วลองใหม่สำเร็จ ต้องเห็นค่าจริง ไม่ใช่ฟอร์มว่าง", () => {
    const view = ui(null, "โหลดพัง");
    view.rerender(
      <ToastProvider>
        <OemWebSettingSection setting={{ tiers: [{ minQty: 4, makingThbPerGram: 2 }], webPriceEnabled: true }} loadError={null} />
      </ToastProvider>
    );
    expect((screen.getByLabelText("ตั้งแต่กี่ชิ้น (ขั้นที่ 1)") as HTMLInputElement).value).toBe("4");
    expect((screen.getByRole("switch") as HTMLInputElement).checked).toBe(true);
  });

  it("ขั้นไม่เรียงถูกกัน · ถูกต้องแล้วส่งพร้อมสวิตช์", async () => {
    save.mockResolvedValue({ ok: true });
    ui({ tiers: [], webPriceEnabled: false });
    type("ตั้งแต่กี่ชิ้น (ขั้นที่ 1)", "3");
    type("กำเหน็จ บาท/กรัม (ขั้นที่ 1)", "2");
    fireEvent.click(screen.getByRole("button", { name: "เพิ่มขั้น" }));
    type("ตั้งแต่กี่ชิ้น (ขั้นที่ 2)", "2");
    type("กำเหน็จ บาท/กรัม (ขั้นที่ 2)", "1");
    submit();
    expect(screen.getByRole("alert").textContent).toContain("ต้องมากกว่าขั้นก่อนหน้า");
    expect(save).not.toHaveBeenCalled();
    type("ตั้งแต่กี่ชิ้น (ขั้นที่ 2)", "9");
    fireEvent.click(screen.getByRole("switch"));
    submit();
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({ tiers: [{ minQty: 3, makingThbPerGram: 2 }, { minQty: 9, makingThbPerGram: 1 }], webPriceEnabled: true })
    );
  });
});
