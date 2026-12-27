import { describe, expect, it } from "vitest";
import { isExemptPath } from "./exempt-path";

describe("isExemptPath — /pee-chong exact เท่านั้น", () => {
  it.each(["/pee-chong", "/pee-chong/"])("เปิด %s", (p) => expect(isExemptPath(p)).toBe(true));
  it.each(["/pee-chongs", "/pee-chong/x", "/pee-chong-admin", "/PEE-CHONG", "/pee-chong/../dashboard", "/robots.txt", "/sitemap.xml"])("ยังล็อก %s", (p) => expect(isExemptPath(p)).toBe(false));
});
