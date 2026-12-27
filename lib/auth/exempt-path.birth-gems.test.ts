import { describe, expect, it } from "vitest";
import { isExemptPath } from "./exempt-path";

describe("isExemptPath — /birth-gems exact เท่านั้น", () => {
  it.each(["/birth-gems", "/birth-gems/"])("เปิด %s", (p) => expect(isExemptPath(p)).toBe(true));
  it.each(["/birth-gemss", "/birth-gems/x", "/birth-gems-admin", "/BIRTH-GEMS", "/birth-gems/../dashboard"])("ยังล็อก %s", (p) => expect(isExemptPath(p)).toBe(false));
});
