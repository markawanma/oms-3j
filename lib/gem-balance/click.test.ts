import { describe, expect, it } from "vitest";
import { validateClick } from "./click";

const ok = { target: "line", gem: "garnet", status: "not_recommended", src: "live" };

describe("validateClick", () => {
  it("รับค่าที่ถูกต้อง และคืนเฉพาะ 4 field", () => {
    expect(validateClick({ ...ok, extra: "1990-01-01", kind: "click" })).toEqual(ok);
  });
  it.each([
    { target: "buy" }, { gem: "ruby" }, { status: "bad" }, { src: "tiktok" }, { gem: undefined }, { target: ["line"] },
  ])("ปฏิเสธ %o", (bad) => {
    expect(validateClick({ ...ok, ...bad })).toBeNull();
  });
});
