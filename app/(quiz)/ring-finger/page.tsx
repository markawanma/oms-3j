import type { Metadata } from "next";
import { TOOLS_ORIGIN } from "@/lib/site/hosts";
import { ToolsHubLink } from "../_components/ToolsHubLink";
import { FINGERS } from "./fingers";

// app/(quiz)/ring-finger/page.tsx — หน้าความรู้ "ใส่แหวนนิ้วไหนดี" (server component static · ไม่มี DB/env/"use server")

const TITLE = "ใส่แหวนนิ้วไหนดี ความหมายทั้ง 5 นิ้ว มือซ้ายหรือขวา | 3J Jewelry";
const DESCRIPTION = `ใส่แหวนนิ้วไหนดีตามความเชื่อ: ${FINGERS.map((f) => `${f.name} ${f.word}`).join(" · ")} พร้อมวัดไซซ์แหวนและลองออกแบบแหวนฟรี`;

export const metadata: Metadata = {
  metadataBase: new URL(TOOLS_ORIGIN),
  alternates: { canonical: "/ring-finger" },
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: true, follow: true },
  openGraph: { type: "article", url: "/ring-finger", title: TITLE, description: DESCRIPTION, siteName: "3J Jewelry", locale: "th_TH", images: [{ url: "/og-ring-finger.jpg", width: 1200, height: 630, alt: TITLE }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og-ring-finger.jpg"] },
};

const FAQ = [
  ["ใส่แหวนนิ้วไหนดี", FINGERS.map((f) => `${f.name}: ${f.meaning}`).join(" · ")],
  ["ผู้หญิงใส่แหวนมือไหน ผู้ชายมือไหน", "ความเชื่อที่พบบ่อยคือ ผู้หญิงใส่มือซ้าย ผู้ชายใส่มือขวา ใส่ข้างที่ถนัดและสบายก็ได้"],
  ["แหวนแต่งงานใส่นิ้วไหน", "นิยมใส่นิ้วนางข้างซ้าย"],
  ["มีกฎนิ้วตามวันเกิดไหม", "มีหลายตำรา แต่ให้คำตอบไม่ตรงกัน หน้านี้จึงไม่สรุปเป็นตาราง เลือกตามความหมายของนิ้ว หรือดูพลอยประจำวันเกิดแทนได้"],
] as const;

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
}).replace(/</g, "\\u003c");

const H2 = "font-quiz-serif text-[22px] font-semibold leading-snug text-[var(--gq-burgundy-dark)]";
const CTA = "inline-flex min-h-12 items-center justify-center rounded-xl px-5 text-center font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gq-burgundy)]";

// มือขวาหงายหลังมือ: โป้งอยู่ซ้าย ก้อยอยู่ขวา · [x, ยอดนิ้ว, มุมเอียง] เรียงตาม FINGERS
const SHAPE = [[112, 152, -40], [104, 62, -6], [150, 44, 0], [196, 60, 6], [240, 100, 14]] as const;

function Hand() {
  return (
    <svg viewBox="0 0 300 330" className="mx-auto w-full max-w-[300px]" role="group" aria-label="แตะนิ้วเพื่ออ่านความหมาย">
      <rect x="84" y="170" width="176" height="150" rx="62" fill="#f1cdb0" />
      {FINGERS.map((f, i) => {
        const [x, top, tilt] = SHAPE[i];
        const bottom = i === 0 ? 280 : 220;
        return (
          <a key={f.id} href={`#${f.id}`} aria-label={`${f.name} ${f.word}`}>
            <g transform={`rotate(${tilt} ${x} ${bottom})`}>
              <rect x={x - 20} y={top} width="40" height={bottom - top} rx="20" fill="#f1cdb0" stroke="#d9a987" />
              <rect x={x - 23} y={top + (bottom - top) * 0.52} width="46" height="13" rx="6" fill={f.hex} />
              <circle cx={x} cy={top + 30} r="15" fill={f.hex} />
              <text x={x} y={top + 35} textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff">{i + 1}</text>
            </g>
          </a>
        );
      })}
    </svg>
  );
}

export default function RingFingerPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      <header className="flex justify-center py-3">
        <ToolsHubLink variant="mark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/3j-logo.png" alt="3J Jewelry" width={87} height={56} />
        </ToolsHubLink>
      </header>

      <section className="grid gap-4 bg-[#1a0f2b] px-4 py-6 text-center text-[#FFF6EF]">
        <h1 className="font-quiz-serif text-[30px] font-semibold leading-tight text-[#f6cd7f]">
          ใส่แหวนนิ้วไหนดี <span className="block text-[18px] text-[#FFF6EF]">แตะนิ้วเพื่ออ่านความหมาย</span>
        </h1>
        <Hand />
      </section>

      <div className="grid gap-8 p-4 pb-10">
        <section className="grid gap-3">
          <h2 className={H2}>ความหมายทั้ง 5 นิ้ว</h2>
          <ul className="grid gap-3">
            {FINGERS.map((f, i) => (
              <li key={f.id} id={f.id} className="flex scroll-mt-4 items-center gap-4 rounded-2xl border-2 border-l-[10px] p-4 target:shadow-lg" style={{ borderColor: f.hex, backgroundColor: `${f.hex}14` }}>
                <span className="grid size-11 shrink-0 place-items-center rounded-full text-[18px] font-bold text-white" style={{ backgroundColor: f.hex }}>{i + 1}</span>
                <div>
                  <h3 className="font-quiz-serif text-[19px] font-semibold">{f.name} <span className="text-[16px]" style={{ color: f.hex }}>{f.word}</span></h3>
                  <p className="text-[14px] leading-relaxed">{f.meaning}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="grid gap-3">
          <h2 className={H2}>มือซ้ายหรือมือขวา</h2>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-2xl bg-[#fdeef3] p-4"><b className="block text-[18px]">ผู้หญิง</b>นิยมใส่มือซ้าย</div>
            <div className="rounded-2xl bg-[#eaf1fb] p-4"><b className="block text-[18px]">ผู้ชาย</b>นิยมใส่มือขวา</div>
          </div>
          <p className="text-center text-[14px] text-[var(--gq-text-muted)]">ใส่ข้างที่สบายมือก็ได้</p>
        </section>

        <section className="grid gap-3 text-center">
          <h2 className={H2}>เลือกแหวนต่อ</h2>
          <a href="/ring-size" className={`${CTA} bg-[var(--gq-burgundy)] text-white`}>วัดไซซ์แหวน</a>
          <a href="/ring-builder" className={`${CTA} border-2 border-[var(--gq-burgundy)] text-[var(--gq-burgundy-dark)]`}>ลองออกแบบแหวนพลอย</a>
          <a href="/birth-gems" className="min-h-11 text-[14px] font-semibold text-[var(--gq-burgundy-dark)] underline underline-offset-4">พลอยประจำวันเกิด 7 วัน</a>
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

        <p className="text-sm text-[var(--gq-text-muted)]">ความหมายของนิ้วเป็นความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ</p>
        <ToolsHubLink variant="back" />
      </div>
    </>
  );
}
