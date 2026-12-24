import type { Metadata } from "next";
import Image, { type StaticImageData } from "next/image";
import { Logo } from "@/components/brand/Logo";
import { AUDIENCE, BRASS_PLATING_NOTE, FAQ, METAL_COMPARE, METAL_LABEL, NOT_ACCEPTED, PREMIUM_BODY, PREMIUM_TITLE, STEPS } from "@/lib/oem-estimate/copy";
import { LINE_OA_URL } from "@/lib/shop/line";
import channelRing from "../ring-builder/_assets/channel4-1.jpg";
import bypassRing from "../ring-builder/_assets/bypass2-1.jpg";
import solitaireRing from "../ring-builder/_assets/solitaire-1.jpg";
import { EstimateProvider, HeaderExit } from "./_components/EstimateProvider";
import { FlipPhotoCard } from "./_components/FlipPhotoCard";
import { BTN_OUTLINE, BTN_PRIMARY, FOCUS, H2, HELP } from "./_components/styles";
import { OemEstimateForm } from "./OemEstimateForm";

export const metadata: Metadata = {
  title: "รับผลิตตามแบบ เงิน 925 และทองเหลือง | 3J Jewelry",
  description: "ส่งแบบให้ทีมดูและประเมินราคาเบื้องต้น งานสั่งผลิตเครื่องประดับเงิน 925 และทองเหลือง",
};

type Card = { name: string; metal?: "silver" | "brass"; kind?: "แหวน" | "จี้" | "ต่างหู" | "กำไล" | "สร้อยคอ"; path: string };

const METAL_CARDS: Card[] = [
  { name: "เงิน 925", metal: "silver", path: "M12 24h24l8 16H4zM16 24l3-10h10l3 10" },
  { name: "ทองเหลือง", metal: "brass", path: "M24 8c10 0 18 3 18 7s-8 7-18 7-18-3-18-7 8-7 18-7zM6 15v18c0 4 8 7 18 7s18-3 18-7V15" },
];
const KIND_CARDS: Card[] = [
  { name: "แหวน", kind: "แหวน", path: "M24 16a13 13 0 1 0 0 26 13 13 0 0 0 0-26zM18 11l3-5h6l3 5-6 6z" },
  { name: "จี้", kind: "จี้", path: "M8 6c4 12 10 16 16 16s12-4 16-16M24 22v5M24 27l8 8-8 9-8-9z" },
  { name: "ต่างหู", kind: "ต่างหู", path: "M14 8v12M34 8v12M14 20a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM34 20a8 8 0 1 0 0 16 8 8 0 0 0 0-16z" },
  { name: "กำไล", kind: "กำไล", path: "M24 12c11 0 20 5 20 12s-9 12-20 12S4 31 4 24s9-12 20-12zM24 18c7 0 13 3 13 6s-6 6-13 6-13-3-13-6 6-6 13-6z" },
  { name: "สร้อย", kind: "สร้อยคอ", path: "M8 8c0 20 8 30 16 30s16-10 16-30M11 22l4 2M16 32l3-3M32 32l-3-3M37 22l-4 2M24 38v5" },
];

// รูปถ่ายจริงชุดเดียวกับ /ring-builder (เจ้าของสั่งใช้ไปก่อน 24 ธ.ค. 69) · การ์ดที่ยังไม่มีรูปของตัวเองใช้ไอคอน (spec §4)
const PHOTOS: Partial<Record<string, StaticImageData>> = { "เงิน 925": channelRing, "ทองเหลือง": channelRing, "แหวน": bypassRing };

const icon = (path: string) => (
  <svg width="64" height="64" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
    <path d={path} />
  </svg>
);

export default function OemEstimatePage() {
  const showPlaceholder = process.env.VERCEL_ENV !== "production";
  const card = (c: Card, className?: string) => (
    <FlipPhotoCard key={c.name} name={c.name} metal={c.metal} kind={c.kind} icon={icon(c.path)} photo={PHOTOS[c.name]} showPlaceholder={showPlaceholder} className={className} />
  );

  return (
    <EstimateProvider>
      <div className="px-5 pb-10 pt-3 sm:px-8">
        <header className="flex items-center justify-between gap-3">
          <HeaderExit />
          <Logo markOnly />
        </header>

        <section className="mt-6 text-center">
          <h1 className="font-quiz-serif text-[26px] font-semibold leading-snug text-[var(--gq-burgundy-dark)]">รับผลิตตามแบบ เงิน 925 และทองเหลือง</h1>
          <p className="mt-3">โรงงานประสบการณ์กว่า 30 ปี ครบวงจร ดูแลทุกขั้นตอนในที่เดียว</p>
          <a href="#estimate" className={`${BTN_PRIMARY} mt-5`}>
            ประเมินราคา
          </a>
          <p className={`${HELP} mt-2`}>ส่งแบบให้ทีมดูได้ ราคาบนหน้านี้เป็นราคาประมาณ</p>
        </section>

        <section aria-labelledby="oem-audience-heading" className="mt-12">
          <h2 id="oem-audience-heading" className={H2}>
            เหมาะกับใคร
          </h2>
          <ul className="mt-3 divide-y divide-[var(--gq-divider)] border-y border-[var(--gq-divider)]">
            {AUDIENCE.map((a) => (
              <li key={a.title} className="py-3">
                <p className="font-semibold">{a.title}</p>
                <p className={HELP}>{a.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="oem-metal-heading" className="mt-12">
          <h2 id="oem-metal-heading" className={H2}>
            เลือกโลหะ
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3">{METAL_CARDS.map((c) => card(c))}</div>
          <p className={`${HELP} mt-2 text-center`}>{BRASS_PLATING_NOTE}</p>
          <table className="mt-4 w-full table-fixed border-collapse text-left text-sm">
            <caption className="sr-only">ตารางเทียบเงิน 925 กับทองเหลือง</caption>
            <thead>
              <tr className="border-b border-[var(--gq-burgundy-border)]">
                <td className="w-[24%]" />
                <th scope="col" className="p-2 font-semibold">{METAL_LABEL.silver}</th>
                <th scope="col" className="p-2 font-semibold">{METAL_LABEL.brass}</th>
              </tr>
            </thead>
            <tbody>
              {METAL_COMPARE.map((r) => (
                <tr key={r.label} className="border-b border-[var(--gq-divider)] align-top">
                  <th scope="row" className="py-2 pr-1 font-medium">{r.label}</th>
                  <td className="p-2">{r.silver}</td>
                  <td className="p-2">{r.brass}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="oem-kind-heading" className="mt-12">
          <h2 id="oem-kind-heading" className={H2}>
            งานที่รับผลิต
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {KIND_CARDS.map((c, i) => card(c, i === KIND_CARDS.length - 1 ? "col-span-2 w-[calc(50%-6px)] justify-self-center" : undefined))}
          </div>
        </section>

        <p className={`${HELP} mt-4 text-center`}>{NOT_ACCEPTED}</p>

        <section aria-labelledby="oem-premium-heading" className="mt-12 rounded-2xl border border-[var(--gq-burgundy-border)] p-4 text-center">
          <h2 id="oem-premium-heading" className={H2}>
            {PREMIUM_TITLE}
          </h2>
          <p className="mt-2">{PREMIUM_BODY}</p>
          <a href={LINE_OA_URL} className={`${BTN_OUTLINE} mt-3`}>
            ส่งรูปทาง LINE
          </a>
        </section>

        <section aria-labelledby="oem-ring-builder-heading" className="mt-12 rounded-2xl border border-[var(--gq-border)] p-4">
          <h2 id="oem-ring-builder-heading" className={H2}>
            เลือกแหวนแบบ 3J ใส่พลอยเอง
          </h2>
          <Image src={solitaireRing} alt="" sizes="(max-width: 560px) 90vw, 480px" className="mt-3 aspect-[4/3] w-full rounded-xl object-cover" />
          <a href="/ring-builder" className={`${BTN_OUTLINE} mt-3`}>
            ดูแบบแหวนและลองพลอย
          </a>
        </section>

        <section aria-labelledby="oem-steps-heading" className="mt-12">
          <h2 id="oem-steps-heading" className={H2}>
            ขั้นตอนการทำงาน
          </h2>
          <ol className="mt-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative flex gap-3 pb-5 last:pb-0">
                {i < STEPS.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-4 top-8 w-px bg-[var(--gq-burgundy-border)]" />}
                <span aria-hidden="true" className="relative flex h-8 w-8 flex-none items-center justify-center rounded-full border border-[var(--gq-burgundy)] bg-white text-sm font-semibold text-[var(--gq-burgundy-dark)]">
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold">{s.title}</p>
                  <p className={HELP}>{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="estimate" className="mt-12 scroll-mt-4">
          <noscript>
            <p className="mb-3 rounded-xl bg-[#FFF1DA] px-3.5 py-2.5 text-[#6B4300]">
              แบบฟอร์มต้องเปิด JavaScript หรือ <a href={LINE_OA_URL} className="underline">ทักทาง LINE</a>
            </p>
          </noscript>
          <OemEstimateForm />
        </section>

        <section aria-labelledby="oem-faq-heading" className="mt-12">
          <h2 id="oem-faq-heading" className={H2}>
            คำถามที่พบบ่อย
          </h2>
          <div className="mt-3 divide-y divide-[var(--gq-divider)] border-y border-[var(--gq-divider)]">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary className={`flex min-h-12 cursor-pointer items-center py-2 font-medium ${FOCUS}`}>{f.q}</summary>
                <p className={`${HELP} pb-3`}>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section aria-labelledby="oem-contact-us" className="mt-12 text-center">
          <p id="oem-contact-us" className={HELP}>
            อยากคุยกับทีมก่อน
          </p>
          <a href={LINE_OA_URL} className={`${BTN_OUTLINE} mt-3`}>
            ทักทาง LINE
          </a>
        </section>
      </div>
    </EstimateProvider>
  );
}
