import { TOOLS_ORIGIN } from "@/lib/site/hosts";

// เปิดให้เข้าถึงบน host tools. เท่านั้น (allowlist ใน lib/site/hosts.ts + next.config.mjs) · บน app. ยังติดด่านล็อกอินเหมือนเดิม
// ไม่ใช้ app/robots.ts: ตัวโหลด metadata ของ Next พังเมื่อ path โปรเจกต์มีเครื่องหมาย ' (build ในเครื่องเจ้าของไม่ได้)
export const dynamic = "force-static";

export function GET() {
  return new Response(`User-Agent: *\nAllow: /\n\nSitemap: ${TOOLS_ORIGIN}/sitemap.xml\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
