import { describe, expect, it } from "vitest";
import { isExemptPath } from "./exempt-path";

describe("isExemptPath — /ring-finger exact เท่านั้น", () => {
  it.each(["/ring-finger", "/ring-finger/"])("เปิด %s", (p) => expect(isExemptPath(p)).toBe(true));
  it.each(["/ring-fingers", "/ring-finger/x", "/ring-finger-admin", "/RING-FINGER", "/ring-finger/../dashboard"])("ยังล็อก %s", (p) => expect(isExemptPath(p)).toBe(false));
});
