import { describe, expect, it } from "vitest";
import { isExemptPath } from "./exempt-path";
import { isToolsPassthroughPath } from "@/lib/site/hosts";

describe("/silver-history exact เท่านั้น", () => {
  it.each(["/silver-history", "/silver-history/"])("เปิด %s", (p) => {
    expect(isExemptPath(p)).toBe(true);
    expect(isToolsPassthroughPath(p)).toBe(true);
  });
  it.each(["/silver-historys", "/silver-history/x", "/silver-history/x.png", "/silver-history-admin", "/SILVER-HISTORY", "/catalog/silver-price"])("ยังล็อก %s", (p) => {
    expect(isExemptPath(p)).toBe(false);
    expect(isToolsPassthroughPath(p)).toBe(false);
  });
});
