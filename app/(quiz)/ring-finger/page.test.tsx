import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import RingFingerPage from "./page";

describe("หน้าใส่แหวนนิ้วไหน", () => {
  it("ครบ 5 นิ้ว และทุกนิ้วบนรูปมือชี้ไปการ์ดที่มีจริง", () => {
    const { container } = render(<RingFingerPage />);
    const cards = screen.getAllByRole("listitem");
    expect(cards).toHaveLength(5);
    expect([...container.querySelectorAll("svg a")].map((a) => a.getAttribute("href")!.slice(1))).toEqual(cards.map((c) => c.id));
  });
  it("บอกว่าเป็นความเชื่อ และไม่พูดเรื่องสุขภาพ/หนี้", () => {
    const { container } = render(<RingFingerPage />);
    expect(container.textContent).toContain("ความเชื่อส่วนบุคคล");
    expect(container.textContent).not.toMatch(/สุขภาพ|อายุยืน|หนี้/);
  });
});
