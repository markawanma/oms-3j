import type { Metadata } from "next";
import { issueFormToken } from "@/lib/gem-quiz/form-token";
import { TOOLS_ORIGIN } from "@/lib/site/hosts";
import { GemBalanceClient } from "./GemBalanceClient";

// app/(quiz)/gem-balance/page.tsx — คำนวณใน browser · force-dynamic เพราะ form token ต้องสด (static = token ค้างจากตอน build แล้วบันทึกหายเงียบ)
// token เป็น null (secret ไม่ตั้ง) = หน้าใช้ได้ปกติ แค่ไม่ส่งสถิติ
export const dynamic = "force-dynamic";

const TITLE = "GEM BALANCE — ปาจื้อ BaZi กับพลอยประจำธาตุ | 3J Jewelry";
const DESCRIPTION = "อ่านธาตุประจำตัวจากวัน เวลา และจังหวัดเกิดตามหลักปาจื้อ แล้วดูว่าพลอยไหนเข้ากับคุณ เป็นความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ";

export const metadata: Metadata = {
  metadataBase: new URL(TOOLS_ORIGIN),
  alternates: { canonical: "/gem-balance" },
  title: "ดูดวงจีนปาจื้อ (ปาจื่อ) ฟรี หาธาตุประจำตัวและพลอยเสริมดวง | 3J Jewelry", // ชื่อใน Google (เจ้าของเคาะ 23 ธ.ค. 69) · การ์ดแชร์ใช้ของเดิม
  description: "ดูดวงจีนปาจื้อ BaZi (ปาจื่อ) ฟรี หาธาตุประจำตัวจากวัน เวลา และจังหวัดเกิด แล้วดูพลอยเสริมดวงที่เข้ากับคุณ เป็นความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ",
  robots: { index: true, follow: true }, // เจ้าของสั่งเปิดให้ Google เก็บ 23 ธ.ค. 69
  openGraph: { url: "/gem-balance", title: TITLE, description: DESCRIPTION, images: [{ url: "/og-gem-balance.jpg", width: 1200, height: 630, alt: TITLE }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og-gem-balance.jpg"] },
};

export default function GemBalancePage() {
  return <GemBalanceClient token={issueFormToken()} />;
}
