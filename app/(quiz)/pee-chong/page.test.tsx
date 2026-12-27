import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { pillars } from "@/lib/gem-balance/engine";
import PeeChongPage from "./page";

describe("หน้าปีชง 2570", () => {
  it("มีครบ 12 นักษัตร · ฉลูชง 100% · มะแม มะโรง จอ ชงร่วม", () => {
    render(<PeeChongPage />);
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(12);
    expect(screen.getByRole("link", { name: /เสริมพลังใจ/ }).getAttribute("href")).toBe("/gem-balance");
    const tag = (label: string) => rows.filter((r) => r.querySelector("h3 + span")?.textContent === label).map((r) => r.querySelector("h3")!.textContent!.split(" ")[0]);
    expect(tag("ชง 100%")).toEqual(["ปีฉลู"]);
    expect(tag("ชงร่วม")).toEqual(["ปีมะโรง", "ปีมะแม", "ปีจอ"]);
    expect(rows[1].textContent).toContain("2540");
    expect(rows.every((r) => r.querySelector("details summary h3") && r.id.startsWith("z"))).toBe(true);
    expect(rows[1].textContent).toContain("ชงตรง");
    expect(rows[7].textContent).toContain("นักษัตรเดียวกับปีนี้");
  });
});

describe("เส้นแบ่งปีนักษัตรของตัวคำนวณ (ลี่ชุน) ตรงกับที่หน้าเขียน", () => {
  it("3 ก.พ. 2540 = ชวด · 5 ก.พ. 2540 = ฉลู", () => {
    expect(pillars({ y: 1997, m: 2, d: 3, hh: 12, mm: 0, lon: 100.5 }).year[1]).toBe("子");
    expect(pillars({ y: 1997, m: 2, d: 5, hh: 12, mm: 0, lon: 100.5 }).year[1]).toBe("丑");
  });
});
