import type { MetadataRoute } from "next";
import { TOOLS_ORIGIN } from "@/lib/site/hosts";

// เปิดให้เข้าถึงบน host tools. เท่านั้น (allowlist ใน lib/site/hosts.ts + next.config.mjs) · บน app. ยังติดด่านล็อกอินเหมือนเดิม
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${TOOLS_ORIGIN}/sitemap.xml` };
}
