import type { Metadata } from "next";
import { TOOLS_HUB_COPY } from "@/lib/tools-hub/config";
import { TOOLS_ORIGIN } from "@/lib/site/hosts";
import { ToolsHub } from "./ToolsHub";

// app/(quiz)/tools/page.tsx — หน้ารวมเครื่องมือลูกค้า (hub) · server component static (ไม่มี DB/env/token · ไม่ import "use server")
// อยู่ใต้ (quiz) เพื่อได้ฟอนต์/token --gq-* และถูก lib/gem-quiz/no-server-action-graph.test.ts เดินครอบอัตโนมัติ
// metadata override ให้ครบ: ของ root layout คือคำอธิบายระบบภายใน (บทเรียน F9 — LINE preview จะโชว์ให้ลูกค้า) · noindex จนเจ้าของสั่ง (design §9 ข้อ 1)
// path /tools exempt จาก auth gate แบบ exact · บน host tools. เข้าที่ "/" (middleware rewrite) · ลิงก์ในหน้า = <a href> ธรรมดา ห้าม next/link
export const metadata: Metadata = {
  // P2 (18 พ.ย. 69): canonical ของ hub = "/" บน tools. (/tools บน app. 307 มา "/" แล้ว)
  metadataBase: new URL(TOOLS_ORIGIN),
  alternates: { canonical: "/" },
  // ยืนยันความเป็นเจ้าของ tools. ใน Google Search Console (ค่าสาธารณะ) · ห้ามลบ ไม่งั้นสถานะยืนยันหลุด
  verification: { google: "HqkjgGMr0NFUdVbkc5lDPLkcmJSENISMuKHPLKxdXM0" },
  title: TOOLS_HUB_COPY.pageTitle,
  description: TOOLS_HUB_COPY.pageDescription,
  robots: { index: true, follow: true }, // เจ้าของสั่งเปิดให้ Google เก็บ 23 ธ.ค. 69
  referrer: "strict-origin",
  openGraph: {
    type: "website",
    url: "/",
    title: TOOLS_HUB_COPY.pageTitle,
    description: TOOLS_HUB_COPY.pageDescription,
    siteName: "3J Jewelry",
    locale: "th_TH",
  },
};

export default function ToolsHubPage() {
  return <ToolsHub />;
}
