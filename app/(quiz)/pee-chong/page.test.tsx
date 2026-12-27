import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PeeChongPage from "./page";

describe("หน้าปีชง 2570", () => {
  it("มีครบ 12 นักษัตร · ฉลูชง 100% · มะแม มะโรง จอ ชงร่วม", () => {
    render(<PeeChongPage />);
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(12);
    const tag = (label: string) => rows.filter((r) => r.querySelector("span")?.textContent === label).map((r) => r.querySelector("h3")!.textContent!.split(" ")[0]);
    expect(tag("ชง 100%")).toEqual(["ปีฉลู"]);
    expect(tag("ชงร่วม")).toEqual(["ปีมะโรง", "ปีมะแม", "ปีจอ"]);
    expect(rows[1].textContent).toContain("2540");
  });
});
