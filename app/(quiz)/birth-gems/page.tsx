import type { Metadata } from "next";
import { TOOLS_ORIGIN } from "@/lib/site/hosts";
import { ToolsHubLink } from "../_components/ToolsHubLink";
import { BirthDayCards, DAYS, Gem } from "../_components/birth-day-stones";

// app/(quiz)/birth-gems/page.tsx — หน้าความรู้ "พลอยประจำวันเกิด 7 วัน" (server component static · ไม่มี DB/env/"use server")

const TITLE = "พลอยประจำวันเกิด 7 วัน สีประจำวันและแหวนพลอย | 3J Jewelry";
const DESCRIPTION = `พลอยประจำวันเกิดตามสีประจำวัน: ${DAYS.map((d) => `${d.day} ${d.color}`).join(" · ")} ดูรายชื่อพลอยแต่ละวัน และลองออกแบบแหวนพลอยฟรี`;

export const metadata: Metadata = {
  metadataBase: new URL(TOOLS_ORIGIN),
  alternates: { canonical: "/birth-gems" },
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: true, follow: true },
  openGraph: { type: "article", url: "/birth-gems", title: TITLE, description: DESCRIPTION, siteName: "3J Jewelry", locale: "th_TH", images: [{ url: "/og-birth-gems.jpg", width: 1200, height: 630, alt: TITLE }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og-birth-gems.jpg"] },
};

const FAQ = [
  ["พลอยประจำวันเกิดมีอะไรบ้าง", DAYS.map((d) => `วัน${d.day} ${d.color}: ${d.stones}`).join(" · ")],
  ["พลอยเสริมดวงใส่แล้วได้ผลจริงไหม", "เป็นความเชื่อส่วนบุคคล ไม่มีการรับรองผล เลือกเม็ดที่ชอบและใส่แล้วสบายใจ โปรดใช้วิจารณญาณ"],
  ["ใส่พลอยสีอื่นที่ไม่ตรงวันเกิดได้ไหม", "ได้ สีประจำวันเป็นแค่จุดเริ่มเลือก ชอบสีไหนใส่สีนั้นได้"],
  ["พลอยประจำวันเกิดกับปาจื้อเหมือนกันไหม", "คนละศาสตร์ สีประจำวันดูจากวันในสัปดาห์ที่เกิด ส่วนปาจื้อดูจากปี เดือน วัน และเวลาเกิด ผลจึงอาจแนะนำพลอยคนละเม็ด"],
] as const;

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
}).replace(/</g, "\\u003c");

const H2 = "font-quiz-serif text-[22px] font-semibold leading-snug text-[var(--gq-burgundy-dark)]";
const CTA = "inline-flex min-h-12 items-center justify-center rounded-xl px-5 text-center font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gq-burgundy)]";

export default function BirthGemsPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      <header className="relative flex justify-center py-3">
        <ToolsHubLink variant="nav" className="absolute right-1 top-1/2 -translate-y-1/2" />
        <ToolsHubLink variant="mark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/3j-logo.png" alt="3J Jewelry" width={87} height={56} />
        </ToolsHubLink>
      </header>

      <section className="grid gap-4 bg-[#1a0f2b] px-4 py-6 text-center text-[#FFF6EF]">
        <h1 className="font-quiz-serif text-[30px] font-semibold leading-tight text-[#f6cd7f]">
          พลอยประจำวันเกิด <span className="block text-[20px] text-[#FFF6EF]">คุณเกิดวันอะไร</span>
        </h1>
        <nav aria-label="เลือกวันเกิด" className="grid grid-cols-4 gap-2">
          {DAYS.map((d) => (
            <a key={d.id} href={`#${d.id}`} className="grid min-h-20 content-center justify-items-center gap-1 rounded-xl bg-white/10 px-1 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#f6cd7f]">
              <Gem hex={d.hex} size={40} />
              <span className="text-[13px] font-semibold">{d.day}</span>
            </a>
          ))}
        </nav>
      </section>

      <div className="grid gap-8 p-4 pb-10">
        <section className="grid gap-3">
          <h2 className={H2}>สีและพลอย 7 วัน</h2>
          <BirthDayCards anchors />
          <p className="text-[14px]">บางชนิดเป็นงานสั่งทำพิเศษ</p>
          <a href="https://lin.ee/PzIJl6j" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-[var(--gq-burgundy)] px-5 font-semibold text-[var(--gq-burgundy-dark)]">ทักแอดมินทาง LINE</a>
        </section>

        <section className="grid gap-3 text-center">
          <h2 className={H2}>ทำเป็นแหวนของคุณ</h2>
          <a href="/ring-builder" className={`${CTA} bg-[var(--gq-burgundy)] text-white`}>ลองออกแบบแหวนพลอย</a>
          <a href="/gem-balance" className={`${CTA} border-2 border-[var(--gq-burgundy)] text-[var(--gq-burgundy-dark)]`}>ดูพลอยตามดวงปาจื้อ ฟรี</a>
          <a href="/ring-size" className="min-h-11 text-[14px] font-semibold text-[var(--gq-burgundy-dark)] underline underline-offset-4">ยังไม่รู้ไซซ์แหวน วัดที่นี่</a>
        </section>

        <section className="grid gap-2">
          <h2 className={H2}>คำถามที่พบบ่อย</h2>
          {FAQ.map(([q, a]) => (
            <details key={q} className="rounded-xl border border-[var(--gq-border)] px-3">
              <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">{q}</summary>
              <p className="pb-3">{a}</p>
            </details>
          ))}
        </section>

        <p className="text-sm text-[var(--gq-text-muted)]">แต่ละตำราจับคู่พลอยกับวันไม่เหมือนกัน เป็นความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ</p>
        <ToolsHubLink variant="back" />
      </div>
    </>
  );
}
