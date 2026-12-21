// lib/gem-quiz/headers.test.ts — อ่าน next.config.mjs จริง + คอมไพล์ source ด้วยตัวเดียวกับ `next build` (buildCustomRoute)
// ยืนยัน /gem-quiz ห้ามฝัง iframe (X-Frame-Options + CSP frame-ancestors) โดยไม่ครอบ asset/API และไม่เปลี่ยน rule ของหน้าอื่น
import { describe, expect, it } from "vitest";
import { buildCustomRoute } from "next/dist/lib/build-custom-route";
import nextConfig from "../../next.config.mjs";

type Rule = { source: string; has?: unknown[]; headers: Array<{ key: string; value: string }> };

async function rules(): Promise<Rule[]> {
  const fn = (nextConfig as unknown as { headers?: () => Promise<Rule[]> }).headers;
  expect(typeof fn).toBe("function");
  return (await fn!()) as Rule[];
}

// rule ที่ไม่มีเงื่อนไข host (rule "/" ของ hub มี has → ไม่นับที่นี่) แล้วดูว่า path ไหนโดน rule ไหน
async function hits(p: string): Promise<Rule[]> {
  return (await rules())
    .filter((r) => !r.has)
    .filter((r) => new RegExp((buildCustomRoute("header", r as never) as { regex: string }).regex, "i").test(p));
}

const FRAME = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
];

describe("next.config headers() — /gem-quiz", () => {
  it("มี rule ของ /gem-quiz ตัวเดียว: exact path ไม่ใช่ /gem-quiz/:path* หรือ wildcard", async () => {
    const gq = (await rules()).filter((r) => r.source.includes("gem-quiz"));
    expect(gq).toHaveLength(1);
    expect(gq[0].source).toBe("/gem-quiz");
    expect(gq[0].source).not.toMatch(/[:*(]/);
    expect(gq[0].has).toBeUndefined();
  });

  it("header ครบ 2 ตัวเท่านั้น (X-Frame-Options DENY + CSP frame-ancestors 'none') · ไม่มี CSP อื่น · ไม่มี Permissions-Policy · ไม่มี Set-Cookie", async () => {
    const rule = (await rules()).find((r) => r.source === "/gem-quiz")!;
    expect(rule.headers).toEqual(FRAME);
    const keys = rule.headers.map((h) => h.key.toLowerCase());
    expect(keys).not.toContain("permissions-policy");
    expect(keys).not.toContain("set-cookie");
    const csp = rule.headers.find((h) => h.key === "Content-Security-Policy")!.value;
    expect(csp).not.toMatch(/script-src|default-src|style-src|connect-src|img-src/);
  });

  it.each(["/gem-quiz", "/gem-quiz/"])("%s (รวม slash ท้าย) โดนเฉพาะ rule gem-quiz และได้ header ครบ", async (p) => {
    const h = await hits(p);
    expect(h.map((r) => r.source)).toEqual(["/gem-quiz"]);
    expect(h[0].headers).toEqual(FRAME);
  });

  it("เคสต้องไม่โดน: asset/API/look-alike/subtree ไม่ได้ header (ความหมายเดิมไม่เปลี่ยน)", async () => {
    for (const p of [
      "/gem-quiz/og.png", "/gem-quiz/x", "/gem-quiz/deep/x.png", "/api/gem-quiz/submit", "/api/gem-quiz/submit/", "/api/gem-quiz",
      "/gem-quizz", "/gem-quiz-x", "/x/gem-quiz", "/api/gem-quiz/x",
    ]) {
      expect(await hits(p), p).toEqual([]);
    }
  });

  it("rule เดิมไม่เปลี่ยน: ring-size 3 header · ring-builder/tools 2 header · หน้าช่าง 6 header · hub / บน tools. มี has host", async () => {
    const all = await rules();
    const by = (s: string) => all.find((r) => r.source === s)!;
    expect(by("/ring-size").headers).toEqual([{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }, ...FRAME]);
    expect(by("/ring-builder").headers).toEqual(FRAME);
    expect(by("/tools").headers).toEqual(FRAME);
    expect(by("/").headers).toEqual(FRAME);
    expect(by("/").has).toEqual([{ type: "host", value: "tools\\.3jthailand\\.com\\.?" }]);
    expect(by("/w/:path*").headers.map((h) => h.key)).toEqual([
      "Referrer-Policy", "X-Robots-Tag", "Cache-Control", "X-Content-Type-Options", "X-Frame-Options", "Content-Security-Policy",
    ]);
  });

  it("redirects app.→tools. ยังอยู่ (/gem-quiz exact) และ headers() ไม่แตะ redirects", async () => {
    const redirects = await (nextConfig as unknown as { redirects: () => Promise<Array<{ source: string; destination: string }>> }).redirects();
    expect(redirects.some((r) => r.source === "/gem-quiz" && r.destination === "https://tools.3jthailand.com/gem-quiz")).toBe(true);
  });
});
