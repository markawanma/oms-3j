// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { SilverPriceStaleBanner } from "./SilverPriceStaleBanner";

afterEach(cleanup);
const last = "2026-12-10T03:06:00.000Z";

describe("SilverPriceStaleBanner", () => {
  it("เตือนเมื่อพลาดเกิน 3 รอบ หรือยังไม่มีราคา", () => {
    render(<SilverPriceStaleBanner freshness={{ ok: true, data: { lastUpdate: last, missed: 4 } }} />);
    expect(screen.getByRole("alert").textContent).toContain("4 รอบ");
    cleanup();
    render(<SilverPriceStaleBanner freshness={{ ok: true, data: { lastUpdate: null, missed: 0 } }} />);
    expect(screen.getByRole("alert").textContent).toContain("ยังไม่มีราคาเงิน");
  });
  it("ไม่แสดงเมื่อพลาด 3 รอบพอดี หรืออ่านไม่ได้", () => {
    render(<SilverPriceStaleBanner freshness={{ ok: true, data: { lastUpdate: last, missed: 3 } }} />);
    expect(screen.queryByRole("alert")).toBeNull();
    render(<SilverPriceStaleBanner freshness={{ ok: false, error: "x" }} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
