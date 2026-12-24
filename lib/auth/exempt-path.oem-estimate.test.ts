import { describe, expect, it } from "vitest";
import { isExemptPath } from "./exempt-path";
import { isToolsPassthroughPath } from "@/lib/site/hosts";

const OPEN = ["/oem-estimate", "/oem-estimate/", "/api/oem-estimate/price", "/api/oem-estimate/submit"];
const GATED = [
  "/oem", "/oem/quote", "/oem-estimates", "/oem-estimate-admin", "/oem-estimate/x", "/OEM-ESTIMATE", "/oem-estimate/x.png",
  "/api/oem-estimate", "/api/oem-estimate/price/x", "/api/oem-estimate/prices", "/api/oem-estimate/submit/x", "/api/oem-estimate/submits",
];

describe("/oem-estimate เปิดแบบ exact", () => {
  it.each(OPEN)("เปิด %s", (p) => {
    expect(isExemptPath(p)).toBe(true);
    expect(isToolsPassthroughPath(p)).toBe(true);
  });
  it.each(GATED)("ปิด %s", (p) => {
    expect(isExemptPath(p)).toBe(false);
    expect(isToolsPassthroughPath(p)).toBe(false);
  });
});
