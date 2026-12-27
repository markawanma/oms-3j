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

// หลังมือเส้นเดียวต่อเนื่อง (โป้งอยู่ซ้าย) · แหวนเงินฝังพลอยสีประจำนิ้ว
const OUTLINE =
  "M116 392C116 356 102 326 82 302C62 278 40 250 26 226C16 207 36 191 52 205C68 221 80 240 96 250C100 214 96 150 92 98C90 68 128 66 130 94C133 134 136 170 140 194C142 158 141 104 141 70C141 40 182 40 182 70C182 110 180 160 183 194C186 160 187 124 190 92C193 64 232 68 229 98C227 134 221 172 219 206C224 184 231 164 237 147C245 124 277 133 269 159C260 192 256 250 249 292C242 334 222 350 220 392Z";

// เรียงตาม FINGERS · band: เส้นแหวนคาดนิ้ว · gem: ตำแหน่งพลอย · tag: ป้ายความหมาย · nail: เล็บ [cx, cy, มุม] · hit: พื้นที่แตะ
const SPOTS = [
  { band: "M55 260Q70 254 76 238", gem: [68, 251], tag: [33, 170], nail: [39, 214, -40], hit: "M20 200L58 196L104 260L70 290Z" },
  { band: "M103 166Q117 175 131 167", gem: [117, 170], tag: [96, 46], nail: [110, 93, -5], hit: "M90 72H132L140 196H96Z" },
  { band: "M147 161Q161 170 176 161", gem: [161.5, 165], tag: [161, 22], nail: [161.5, 69, 0], hit: "M141 46H182V194H141Z" },
  { band: "M191 165Q204 175 216 167", gem: [204, 170], tag: [227, 46], nail: [210, 92, 5], hit: "M190 72H230L219 204H184Z" },
  { band: "M226 197Q238 208 252 203", gem: [239, 203], tag: [262, 108], nail: [253, 150, 17], hit: "M236 136L272 148L258 232L220 220Z" },
] as const;

function Hand() {
  return (
    <svg id="hand" viewBox="0 0 296 392" className="scroll-mt-4 mx-auto w-full max-w-[300px]" role="group" aria-label="แตะนิ้วเพื่ออ่านความหมาย">
      <defs>
        <linearGradient id="skin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbe0cb" />
          <stop offset="1" stopColor="#e3ac86" />
        </linearGradient>
        <linearGradient id="silver" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#b9bfc9" />
          <stop offset="1" stopColor="#eef0f4" />
        </linearGradient>
      </defs>
      <path d={OUTLINE} fill="url(#skin)" stroke="#c98e68" strokeWidth="1.5" strokeLinejoin="round" />
      {/* เส้นข้อนิ้วและเอ็นหลังมือจางๆ */}
      <path d="M101 130q11 4 22 0M150 112q11 4 22 0M199 128q11 4 21 1M242 178q9 6 18 5M118 214q6 40 22 80M161 214q-1 40 2 76M205 218q-8 38-22 74" fill="none" stroke="#c98e68" strokeWidth="1.2" strokeLinecap="round" opacity="0.45" />
      {FINGERS.map((f, i) => {
        const { band, gem, tag, nail, hit } = SPOTS[i];
        const [gx, gy] = gem, [tx, ty] = tag, [nx, ny, turn] = nail;
        return (
          <a key={f.id} href={`#${f.id}`} aria-label={`${f.name} ${f.word}`} className="group cursor-pointer">
            <path d={hit} fill="transparent" />
            <ellipse cx={nx} cy={ny} rx="11" ry="16" transform={`rotate(${turn} ${nx} ${ny})`} fill="#f7c4c0" stroke="#d99a8c" />
            <path d={band} fill="none" stroke="#7d8492" strokeWidth="11" strokeLinecap="round" />
            <path d={band} fill="none" stroke="url(#silver)" strokeWidth="8" strokeLinecap="round" />
            <circle cx={gx} cy={gy} r="9" fill={f.hex} stroke="#fff" strokeWidth="2.5" />
            <circle cx={gx - 3} cy={gy - 3} r="2.6" fill="#fff" opacity="0.75" />
            <rect x={tx - 31} y={ty - 13} width="62" height="26" rx="13" fill={f.hex} stroke="#fff" strokeWidth="1.5" className="group-focus-visible:stroke-[#f6cd7f] group-focus-visible:[stroke-width:4]" />
            <text x={tx} y={ty + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">{f.word}</text>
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
      <header className="relative flex justify-center py-3">
        <ToolsHubLink variant="nav" className="absolute right-1 top-1/2 -translate-y-1/2" />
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
                  <a href="#hand" className="inline-flex min-h-11 items-center text-[14px] font-semibold underline underline-offset-4">เลือกนิ้วอื่น</a>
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
