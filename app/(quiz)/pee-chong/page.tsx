import type { Metadata } from "next";
import { zodiacClash, ZODIAC_LABEL } from "@/lib/gem-balance/deep";
import { TOOLS_ORIGIN } from "@/lib/site/hosts";
import { ToolsHubLink } from "../_components/ToolsHubLink";
import { AnimalArt, Icon } from "./art";
import { OpenOnHash } from "./OpenOnHash";

// app/(quiz)/pee-chong/page.tsx — หน้าความรู้ "ปีชง" (server component static · ไม่มี DB/env/"use server")
// URL ไม่ใส่ปี: ปีหน้าเปลี่ยนค่าคงที่ 3 ตัวด้านล่าง + ข้อความวันเริ่มปี
// ตารางชงมาจาก zodiacClash() ตัวเดียวกับหน้าดูดวง — ห้ามพิมพ์มือ
// เจ้าของสั่งขึ้นจริง 28 ธ.ค. 69 · ซินแสตรวจตารางชง/วันเริ่มปี/ข้อแนะนำแล้ว (เจ้าของยืนยัน 28 ธ.ค.)
const YEAR_BE = 2570;
const YEAR_ANIMAL = "มะแม";
const YEAR_BRANCH = "未";

const ANIMALS = [
  ["子", "ชวด", "หนู"], ["丑", "ฉลู", "วัว"], ["寅", "ขาล", "เสือ"], ["卯", "เถาะ", "กระต่าย"],
  ["辰", "มะโรง", "มังกร"], ["巳", "มะเส็ง", "งูเล็ก"], ["午", "มะเมีย", "ม้า"], ["未", "มะแม", "แพะ"],
  ["申", "วอก", "ลิง"], ["酉", "ระกา", "ไก่"], ["戌", "จอ", "หมา"], ["亥", "กุน", "หมู"],
] as const;

/** ปี พ.ศ. ที่เกิดของนักษัตรลำดับ i (ชวด = 0) ช่วง 2483–2569 (ก่อน 2483 ปีใหม่ไทยคือ 1 เม.ย. การแปลง พ.ศ.→ค.ศ. แบบลบ 543 จะผิด) */
const birthYears = (i: number) =>
  Array.from({ length: 2569 - 2483 + 1 }, (_, k) => 2483 + k).filter((be) => (be - 543 - 4) % 12 === i);

const ROWS = ANIMALS.map(([branch, name, animal], i) => ({
  i, name, animal, years: birthYears(i), clash: zodiacClash(branch, YEAR_BRANCH),
}));
const namesOf = (kind: "direct" | "shared") => ROWS.filter((r) => r.clash === kind).map((r) => `ปี${r.name}`);

const TITLE = `ปีชง ${YEAR_BE} ปี${YEAR_ANIMAL} มีปีไหนบ้าง เช็กฟรีจากวันเกิด | 3J Jewelry`;
const DESCRIPTION = `ปีชง ${YEAR_BE} ปี${YEAR_ANIMAL}: ชง 100% คือ${namesOf("direct").join(" ")} ชงร่วมคือ${namesOf("shared").join(" ")} ดูปีเกิดครบ 12 นักษัตร และเช็กดวงปาจื้อจากวันเกิดฟรี`;

export const metadata: Metadata = {
  metadataBase: new URL(TOOLS_ORIGIN),
  alternates: { canonical: "/pee-chong" },
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: true, follow: true },
  openGraph: { type: "article", url: "/pee-chong", title: TITLE, description: DESCRIPTION, siteName: "3J Jewelry", locale: "th_TH", images: [{ url: "/og-pee-chong.jpg", width: 1200, height: 630, alt: TITLE }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og-pee-chong.jpg"] },
};

const FAQ = [
  [`ปีชง ${YEAR_BE} มีปีอะไรบ้าง`, `ชง 100% คือ${namesOf("direct").join(" ")} ส่วนชงร่วมคือ${namesOf("shared").join(" ")}`],
  [`ปีชง ${YEAR_BE} เริ่มเมื่อไหร่`, `ถ้านับตามตรุษจีน ปี${YEAR_ANIMAL}เริ่ม 6 กุมภาพันธ์ ${YEAR_BE} ส่วนตำราปาจื้อนับจากวันลี่ชุน ราว 4 กุมภาพันธ์`],
  ["เกิดเดือนมกราคมหรือต้นกุมภาพันธ์ นับปีไหน", "ตามปาจื้อ คนที่เกิดก่อนวันลี่ชุน (ราว 4 กุมภาพันธ์) นับเป็นนักษัตรของปีก่อนหน้า ใช้ปุ่มเช็กจากวันเกิดจะได้ผลตรงกว่าดูจากปี พ.ศ."],
  ["ปีชงแปลว่าจะเกิดเรื่องไม่ดีใช่ไหม", "ไม่ใช่คำทำนายว่าจะเกิดอะไรขึ้น หลายคนใช้เป็นเครื่องเตือนใจให้คิดรอบคอบขึ้น เป็นความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ"],
] as const;

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
}).replace(/</g, "\\u003c");

const H2 = "font-quiz-serif text-[22px] font-semibold leading-snug text-[var(--gq-burgundy-dark)]";
const CTA = "inline-flex min-h-12 items-center justify-center rounded-xl bg-[var(--gq-burgundy)] px-5 text-center font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gq-burgundy)]";

// สีบอกระดับ: แดง = ชง 100% · ส้ม = ชงร่วม · เขียว = ไม่ชง (มีไอคอน+ข้อความกำกับ ไม่พึ่งสีอย่างเดียว)
const LEVEL = {
  direct: { icon: "alert", card: "border-[#c62828] bg-[#fdecea]", tag: "bg-[#c62828] text-white" },
  shared: { icon: "half", card: "border-[#e08a00] bg-[#fff4df]", tag: "bg-[#9a5b00] text-white" },
  none: { icon: "check", card: "border-[#cfe3d7] bg-[#f3f9f5]", tag: "bg-[#2e6b4f] text-white" },
} as const;
const HIT = [...ROWS.filter((r) => r.clash === "direct"), ...ROWS.filter((r) => r.clash === "shared")];

// คำอธิบายมาจากกติกาเดียวกับ zodiacClash() (ตำแหน่งนักษัตรเทียบปีมะแม) — ห้ามเติมคำทำนายรายนักษัตรโดยไม่ผ่านซินแส
function why(name: string, level: keyof typeof LEVEL) {
  if (level === "direct") return `ปี${name}อยู่ตรงข้ามกับปี${YEAR_ANIMAL}ในรอบ 12 นักษัตร ตามความเชื่อเรียกว่าชงตรง หรือชง 100%`;
  if (level === "none") return `ปี${name}ไม่อยู่ในกลุ่มชงของปี${YEAR_ANIMAL}`;
  if (name === YEAR_ANIMAL) return `ปี${name}เป็นนักษัตรเดียวกับปีนี้ หน้านี้นับเป็นชงร่วม`;
  return `ปี${name}ห่างจากปี${YEAR_ANIMAL} 3 ตำแหน่งในรอบ 12 นักษัตร หน้านี้นับเป็นชงร่วม`;
}

function Tag({ level }: { level: keyof typeof LEVEL }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${LEVEL[level].tag}`}>
      <Icon name={LEVEL[level].icon} size={14} />
      {ZODIAC_LABEL[level]}
    </span>
  );
}

const PILLARS = [["ปี", "นักษัตรเกิด"], ["เดือน", "ฤดูที่เกิด"], ["วัน", "ธาตุประจำตัว"], ["เวลา", "ช่วงชีวิต"]] as const;
const CARE = [["temple", "ไหว้หรือฝากดวง", "วัดจีน ศาลเจ้า ช่วงต้นปี"], ["gem", "เสริมพลังใจ", "เครื่องประดับหรือพลอยที่ชอบ"], ["heart", "ไม่ต้องกังวล", "ไม่มีข้อไหนที่ต้องทำ"]] as const;

export default function PeeChongPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      <OpenOnHash />
      <header className="relative flex justify-center py-3">
        <ToolsHubLink variant="nav" className="absolute right-1 top-1/2 -translate-y-1/2" />
        <ToolsHubLink variant="mark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/3j-logo.png" alt="3J Jewelry" width={87} height={56} />
        </ToolsHubLink>
      </header>

      <section className="grid gap-4 bg-[#1a0f2b] bg-cover bg-bottom px-4 py-6 text-center text-[#FFF6EF]" style={{ backgroundImage: "linear-gradient(rgba(26,15,43,.82),rgba(26,15,43,.7)),url(/gem-year-goat.jpg)" }}>
        <h1 className="font-quiz-serif text-[34px] font-semibold leading-tight text-[#f6cd7f]">
          ปีชง {YEAR_BE} <span className="block text-[20px] text-[#FFF6EF]">ปี{YEAR_ANIMAL} ธาตุไฟ มีปีไหนบ้าง</span>
        </h1>
        <div className="grid grid-cols-4 gap-2">
          {HIT.map((r) => (
            <a key={r.name} href={`#z${r.i}`} className={`grid content-start justify-items-center gap-1 rounded-xl border-2 px-1 py-2 text-[var(--gq-text)] ${LEVEL[r.clash!].card}`}>
              <AnimalArt index={r.i} size={56} />
              <b className="text-[14px]">ปี{r.name}</b>
              <b className={`text-[13px] ${r.clash === "direct" ? "text-[#c62828]" : "text-[#9a5b00]"}`}>{ZODIAC_LABEL[r.clash!]}</b>
            </a>
          ))}
        </div>
        <a href="/gem-balance?q=chong" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#f6cd7f] px-5 font-semibold text-[#2a1406]">เช็กจากวันเกิดของคุณ ฟรี</a>
      </section>

      <div className="grid gap-8 p-4 pb-10">
        <section className="grid gap-3">
          <h2 className={H2}>หานักษัตรของคุณ</h2>
          <div className="flex flex-wrap gap-2">
            <Tag level="direct" />
            <Tag level="shared" />
            <Tag level="none" />
          </div>
          <ul className="grid grid-cols-2 gap-2">
            {ROWS.map((r) => {
              const level = r.clash ?? "none";
              return (
                <li key={r.name} id={`z${r.i}`} className={`scroll-mt-3 rounded-2xl border-2 has-[details[open]]:col-span-2 ${LEVEL[level].card}`}>
                  <details className="group h-full open:h-auto">
                    <summary className="grid h-full cursor-pointer list-none content-start group-open:h-auto justify-items-center gap-1 px-2 py-3 text-center [&::-webkit-details-marker]:hidden">
                      <AnimalArt index={r.i} />
                      <h3 className="font-semibold leading-tight">ปี{r.name} <span className="block text-[13px] font-normal text-[var(--gq-text-muted)]">({r.animal})</span></h3>
                      <Tag level={level} />
                      <p className="text-[13px] leading-relaxed text-[var(--gq-text-muted)]">พ.ศ. {r.years.join(" · ")}</p>
                      <span className="text-[13px] font-semibold text-[var(--gq-burgundy-dark)] underline underline-offset-4 group-open:hidden">อ่านต่อ</span>
                      <span className="hidden text-[13px] font-semibold text-[var(--gq-burgundy-dark)] underline underline-offset-4 group-open:inline">ย่อ</span>
                    </summary>
                    <div className="grid gap-2 border-t border-black/10 px-4 py-3 text-[14px] leading-relaxed">
                      <p>{why(r.name, level)}</p>
                      <p>เกิดช่วง 1 ม.ค. ถึงก่อนราว 4 ก.พ. นับเป็นนักษัตรของปีก่อนหน้า</p>
                      <p className="text-[13px] text-[var(--gq-text-muted)]">เป็นความเชื่อ แต่ละสำนักอาจจัดกลุ่มชงต่างกัน</p>
                      <a href="/gem-balance?q=chong" className={CTA}>เช็กจากวันเกิดของคุณ</a>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
          <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-[var(--gq-border)] text-center text-[13px]">
            <p className="bg-[var(--gq-burgundy-soft)] p-2">เกิด 1 ม.ค. ถึงก่อน ~4 ก.พ.<b className="block">นับเป็นปีก่อนหน้า</b></p>
            <p className="p-2">เกิดหลังวันลี่ชุน (~4 ก.พ.)<b className="block">นับตามปีนั้น</b></p>
          </div>
        </section>

        <section className="grid gap-3">
          <h2 className={H2}>ปาจื้อดูมากกว่าปีเกิด</h2>
          <div className="grid grid-cols-4 gap-2 text-center">
            {PILLARS.map(([name, about], i) => (
              <div key={name} className={`grid gap-1 rounded-t-xl border-2 border-b-8 px-1 py-3 ${i === 0 ? "border-[var(--gq-burgundy)] bg-[var(--gq-burgundy-soft)]" : "border-[#d9b36c] bg-[#fdf8ee]"}`}>
                <b className="font-quiz-serif text-[18px]">{name}</b>
                <span className="text-[13px] leading-tight text-[var(--gq-text-muted)]">{about}</span>
              </div>
            ))}
          </div>
          <p className="text-center text-[14px]">ปีเกิดเป็นแค่ 1 ใน 4 เสา</p>
          <a href="/gem-balance" className={CTA}>ดูดวงปาจื้อจากวันเกิด</a>
        </section>

        <section className="grid gap-3">
          <h2 className={H2}>ชงแล้วทำอย่างไรดี</h2>
          <div className="grid grid-cols-3 gap-2 text-center">
            {CARE.map(([icon, head, sub]) => {
              const go = icon === "gem";
              const Card = go ? "a" : "div";
              return (
                <Card key={head} href={go ? "/gem-balance" : undefined} className={`grid content-start justify-items-center gap-1.5 rounded-2xl bg-[var(--gq-burgundy-soft)] px-2 py-3 text-[var(--gq-burgundy-dark)] ${go ? "border-2 border-[var(--gq-burgundy)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gq-burgundy)]" : ""}`}>
                  <Icon name={icon} size={34} />
                  <b className="text-[14px] leading-tight">{head}</b>
                  <span className="text-[13px] leading-snug text-[var(--gq-text-muted)]">{sub}</span>
                  {go && <span className="text-[13px] font-semibold underline underline-offset-4">เลือกพลอย</span>}
                </Card>
              );
            })}
          </div>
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

        <p className="text-sm text-[var(--gq-text-muted)]">ข้อมูลตามความเชื่อโหราศาสตร์จีน เป็นความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ</p>
        <ToolsHubLink variant="back" />
      </div>
    </>
  );
}
