import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LazyDeep } from "./LazyDeep";

vi.mock("../_screens/Deep", () => {
  throw new Error("chunk");
});

describe("LazyDeep", () => {
  it("โหลด chunk ไม่ได้ = ขึ้นปุ่มลองใหม่ ไม่โยน error ล้มทั้งหน้า", async () => {
    render(<LazyDeep {...({} as Parameters<typeof LazyDeep>[0])} />);
    expect(await screen.findByRole("button", { name: /ลอง/ })).toBeTruthy();
  });
});
