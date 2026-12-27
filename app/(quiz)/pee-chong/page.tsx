import type { Metadata } from "next";
import { zodiacClash, ZODIAC_LABEL } from "@/lib/gem-balance/deep";
import { TOOLS_ORIGIN } from "@/lib/site/hosts";
import { ToolsHubLink } from "../_components/ToolsHubLink";

// app/(quiz)/pee-chong/page.tsx — หน้าความรู้ "ปีชง" (server component static · ไม่มี DB/env/"use server")
// URL ไม่ใส่ปี: ปีหน้าเปลี่ยนค่าคงที่ 3 ตัวด้านล่าง + ข้อความวันเริ่มปี
// ตารางชงมาจาก zodiacClash() ตัวเดียวกับหน้าดูดวง — ห้ามพิมพ์มือ
// TODO_OWNER: ตารางชงและข้อความรอซินแสตรวจก่อนขึ้นจริง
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
  name, animal, years: birthYears(i), clash: zodiacClash(branch, YEAR_BRANCH),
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
});

const H2 = "font-quiz-serif text-[22px] font-semibold leading-snug text-[var(--gq-burgundy-dark)]";
const CTA = "inline-flex min-h-12 items-center justify-center rounded-xl bg-[var(--gq-burgundy)] px-5 text-center font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gq-burgundy)]";
const TAG = { direct: "bg-[var(--gq-burgundy)] text-white", shared: "bg-[var(--gq-burgundy-soft)] text-[var(--gq-burgundy-dark)]" } as const;

export default function PeeChongPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      <header className="flex justify-center py-3">
        <ToolsHubLink variant="mark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/3j-logo.png" alt="3J Jewelry" width={87} height={56} />
        </ToolsHubLink>
      </header>
      <section className="grid gap-3 bg-[var(--gq-burgundy)] px-4 py-7 text-[#FFF6EF]">
        <h1 className="font-quiz-serif text-[30px] font-semibold leading-snug">ปีชง {YEAR_BE} ปี{YEAR_ANIMAL} <span className="block">มีปีไหนบ้าง</span></h1>
        <p>ปี {YEAR_BE} เป็นปี{YEAR_ANIMAL} ธาตุไฟ นักษัตรที่นับว่าชงมี 4 ปี</p>
        <p><b>ชง 100%:</b> {namesOf("direct").join(" ")}</p>
        <p><b>ชงร่วม:</b> {namesOf("shared").join(" ")}</p>
        <a href="/gem-balance" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#FFF6EF] px-5 font-semibold text-[var(--gq-burgundy-dark)]">เช็กจากวันเกิดของคุณ ฟรี</a>
      </section>
      <div className="grid gap-7 p-4 pb-10">
        <section className="grid gap-2">
          <h2 className={H2}>ตารางปีชง {YEAR_BE} ครบ 12 นักษัตร</h2>
          <ul className="grid gap-2">
            {ROWS.map((r) => (
              <li key={r.name} className="grid gap-1 rounded-xl border border-[var(--gq-border)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold">ปี{r.name} ({r.animal})</h3>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-semibold ${r.clash ? TAG[r.clash] : "text-[var(--gq-text-muted)]"}`}>{ZODIAC_LABEL[r.clash ?? "none"]}</span>
                </div>
                <p className="text-sm text-[var(--gq-text-muted)]">เกิด พ.ศ. {r.years.join(" · ")}</p>
              </li>
            ))}
          </ul>
          <p className="text-sm text-[var(--gq-text-muted)]">ถ้าเกิดเดือนมกราคมหรือต้นกุมภาพันธ์ (ก่อนวันลี่ชุน) ตามปาจื้อให้นับเป็นนักษัตรของปีก่อนหน้า</p>
        </section>
        <section className="grid gap-3">
          <h2 className={H2}>ปาจื้อดูมากกว่าปีเกิด</h2>
          <p>ปาจื้อ (BaZi) อ่านจากสี่เสา คือ ปี เดือน วัน และเวลาเกิด คนเกิดปีเดียวกันจึงมีดวงต่างกันได้ ใส่วันเกิดเพื่อดูธาตุประจำตัว ดูว่าปี{YEAR_ANIMAL}เกี่ยวกับดวงของคุณอย่างไร และพลอยเสริมประจำปีที่เข้ากับดวง</p>
          <a href="/gem-balance" className={CTA}>ดูดวงปาจื้อจากวันเกิด</a>
        </section>
        <section className="grid gap-2">
          <h2 className={H2}>ชงแล้วทำอย่างไรดี</h2>
          <p>ตามความเชื่อ หลายคนไปฝากดวงชะตาที่วัดจีนหรือศาลเจ้าช่วงต้นปี บางคนใส่เครื่องประดับหรือพลอยที่ชอบเป็นเครื่องเตือนใจ ไม่มีข้อไหนที่ต้องทำ และไม่จำเป็นต้องกังวล</p>
        </section>
        <section className="grid gap-3">
          <h2 className={H2}>คำถามที่พบบ่อย</h2>
          {FAQ.map(([q, a]) => (
            <div key={q} className="grid gap-1">
              <h3 className="font-semibold">{q}</h3>
              <p>{a}</p>
            </div>
          ))}
        </section>
        <p className="text-sm text-[var(--gq-text-muted)]">ข้อมูลตามความเชื่อโหราศาสตร์จีน เป็นความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ</p>
        <ToolsHubLink variant="back" />
      </div>
    </>
  );
}
