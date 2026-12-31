import type { Metadata } from "next";
import { TOOLS_ORIGIN } from "@/lib/site/hosts";
import { readSilverHistory } from "@/lib/silver-history/server";
import { ToolsHubLink } from "../_components/ToolsHubLink";
import { HistoryView } from "./HistoryView";

// หน้าราคาเงินแท่งย้อนหลัง 90 วัน (สาธารณะ · อ่านอย่างเดียว · ราคาขายออกเท่านั้น)
export const dynamic = "force-dynamic";

const TITLE = "ราคาเงินแท่ง 999.9 ย้อนหลัง 90 วัน | 3J Jewelry";
const DESCRIPTION = "กราฟและตารางราคาขายออกเงินแท่ง 999.9 ของ 3J Jewelry ย้อนหลัง 90 วัน ขนาด 0.5 บาท ถึง 1 กิโลกรัม";

export const metadata: Metadata = {
  metadataBase: new URL(TOOLS_ORIGIN),
  alternates: { canonical: "/silver-history" },
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: true, follow: true },
  openGraph: { type: "website", url: "/silver-history", title: TITLE, description: DESCRIPTION, siteName: "3J Jewelry", locale: "th_TH" },
};

export default async function SilverHistoryPage() {
  const rows = await readSilverHistory();
  return (
    <div className="flex flex-col gap-5 px-5 py-4">
      <ToolsHubLink variant="text" className="self-start" />
      <header>
        <h1 className="font-quiz-serif text-[24px] font-semibold leading-snug text-[var(--gq-burgundy-dark)]">
          ราคาเงินแท่ง 999.9 <span className="whitespace-nowrap">ย้อนหลัง 90 วัน</span>
        </h1>
        <p className="mt-1 text-[14px] text-[var(--gq-text-muted)]">ราคาขายออกของ 3J Jewelry วันละ 1 ค่า (ค่าที่บันทึกล่าสุดของวันนั้น)</p>
      </header>
      {rows === null ? <p className="text-[15px]">โหลดข้อมูลราคาไม่สำเร็จ กรุณาลองใหม่อีกครั้ง</p> : <HistoryView rows={rows} />}
      <p className="text-[13px] leading-relaxed text-[var(--gq-text-muted)]">
        ช่วงที่เส้นกราฟขาดคือช่วงที่ไม่มีข้อมูลบันทึก ราคาเปลี่ยนได้ระหว่างวัน กรุณาดูราคาปัจจุบันก่อนซื้อ หน้านี้แสดงราคาที่ผ่านมา ไม่ใช่การคาดการณ์ราคาหรือคำแนะนำการลงทุน
      </p>
      <a
        href="https://www.3jthailand.com/silver-price"
        className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[var(--gq-burgundy)] px-5 font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gq-burgundy)]"
      >
        ดูราคาเงินแท่งวันนี้
      </a>
    </div>
  );
}
