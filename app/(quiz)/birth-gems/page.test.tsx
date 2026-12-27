import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import BirthGemsPage from "./page";

describe("หน้าพลอยประจำวันเกิด", () => {
  it("ครบ 7 วัน เรียงอาทิตย์–เสาร์ และปุ่มด้านบนชี้ไปการ์ดที่มีจริง", () => {
    const { container } = render(<BirthGemsPage />);
    const cards = screen.getAllByRole("listitem");
    expect(cards.map((c) => c.querySelector("h3 span")!.textContent)).toEqual(["วันอาทิตย์", "วันจันทร์", "วันอังคาร", "วันพุธ", "วันพฤหัสบดี", "วันศุกร์", "วันเสาร์"]);
    // สีขึ้นก่อนในหัวการ์ด รายชื่อพลอยอยู่บรรทัดล่าง
    expect(cards[0].querySelector("h3")!.textContent).toBe("วันอาทิตย์สีแดง");
    expect(cards[0].querySelector("p")!.textContent).toContain("โกเมน ทับทิม");
    const anchors = [...container.querySelectorAll('nav a')].map((a) => a.getAttribute("href")!.slice(1));
    expect(anchors).toEqual(cards.map((c) => c.id));
  });
  it("บอกว่าเป็นความเชื่อ และแยกจากปาจื้อ", () => {
    const { container } = render(<BirthGemsPage />);
    expect(container.textContent).toContain("ความเชื่อส่วนบุคคล");
    expect(container.textContent).toContain("คนละศาสตร์");
  });
});
